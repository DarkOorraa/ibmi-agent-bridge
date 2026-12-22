'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareQuery, runSqlQuery } = require('../sql-query');
const connection = runSQL => ({ getConfig: () => ({ name: 'DEV' }), runSQL });

test('preserves CTE, comments, ordering and inner limits under the outer cap', () => {
  const { query, maxRows } = prepareQuery({ sql: '-- header\nWITH x AS (SELECT 1 AS N FROM SYSIBM.SYSDUMMY1)\nSELECT N FROM x ORDER BY N FETCH FIRST 5 ROWS ONLY; -- end', maxRows: 2 });
  assert.equal(maxRows, 2);
  assert.match(query, /^\s*WITH x AS/);
  assert.match(query, /SELECT \* FROM \(\nSELECT N FROM x ORDER BY N FETCH FIRST 5 ROWS ONLY/);
  assert.match(query, /FETCH FIRST 3 ROWS ONLY$/);
});

test('supports quoted keywords, escaped strings, CASE, REPLACE, nested selects and nested comments', () => {
  const { query } = prepareQuery({ sql: `/* a /* b */ c */ SELECT CASE WHEN N = 1 THEN REPLACE('don''t DELETE', 'x', 'y') ELSE "UPDATE" END AS "VALUE" FROM (SELECT 1 AS N FROM SYSIBM.SYSDUMMY1) T` });
  assert.match(query, /CASE WHEN/);
  assert.match(query, /FETCH FIRST 101 ROWS ONLY$/);
});

test('rejects writes, scripts, directives, data-change selects and known side-effect routines before dispatch', async () => {
  let calls = 0;
  const db = connection(async () => { calls++; return []; });
  for (const sql of [
    'DELETE FROM L.T', 'SELECT 1; DELETE FROM L.T', 'SELECT 1; SELECT 2',
    'WITH x AS (DELETE FROM L.T) SELECT * FROM x',
    'SELECT * FROM FINAL TABLE (UPDATE L.T SET X=1)', 'SELECT * FROM L.T FOR UPDATE',
    'SELECT * INTO L.COPY FROM L.T', '@DLTF FILE(L/T)', 'SELECT 1\n@DLTF FILE(L/T)',
    "SELECT 'text\n@DLTF FILE(L/T)' AS X FROM SYSIBM.SYSDUMMY1",
    "SELECT QSYS2.QCMDEXC('DLTF FILE(L/T)') FROM SYSIBM.SYSDUMMY1",
    `SELECT QSYS2."QCMDEXC"('x') FROM SYSIBM.SYSDUMMY1`,
    "SELECT SYSTOOLS.HTTPPOSTCLOB('x','y','z') FROM SYSIBM.SYSDUMMY1",
    "SELECT QSYS2.IFS_WRITE('/tmp/x','x') FROM SYSIBM.SYSDUMMY1",
    "SELECT 'a;b' AS TEXT FROM SYSIBM.SYSDUMMY1",
    "SELECT 'a--b' AS X FROM SYSIBM.SYSDUMMY1",
    'SELECT (1', "SELECT 'x", 'SELECT /* open', 'SELECT 1\u0000',
    'WITH x AS (SELECT 1 FROM SYSIBM.SYSDUMMY1) DELETE FROM L.T'
  ]) await assert.rejects(runSqlQuery(db, { sql }));
  assert.equal(calls, 0);
});

test('validates input and row limits', () => {
  for (const input of [null, [], {}, { sql: '' }, { sql: 'x'.repeat(20001) },
    { sql: 'SELECT 1', maxRows: 0 }, { sql: 'SELECT 1', maxRows: 1001 },
    { sql: 'SELECT 1', maxRows: 1.5 }, { sql: 'SELECT 1', maxRows: '5' },
    { sql: 'SELECT 1', unexpected: true }]) assert.throws(() => prepareQuery(input));
});

test('uses active SQL API and reports truncation without claiming total row count', async () => {
  let dispatched;
  const result = await runSqlQuery(connection(async (sql, options) => {
    dispatched = { sql, options }; return [{ N: 1 }, { N: 2 }, { N: 3 }];
  }), { sql: 'SELECT N FROM L.T', maxRows: 2 });
  assert.equal(typeof dispatched.sql, 'string');
  assert.equal(dispatched.options.rows, 3);
  assert.match(dispatched.sql, /FETCH FIRST 3 ROWS ONLY$/);
  assert.equal(result.connection, 'DEV');
  assert.deepEqual(result.rows, [{ N: 1 }, { N: 2 }]);
  assert.equal(result.rowCount, 2);
  assert.equal(result.truncated, true);
  assert.equal(result.truncationReason, 'rowLimit');
});

test('supports the legacy content SQL API', async () => {
  let query;
  const result = await runSqlQuery({ getConfig: () => ({ name: 'DEV-OLD' }), getContent: () => ({
    runSQL: async sql => { query = sql; return [{ TEXT: 'ไทย', EMPTY: null }]; }
  }) }, { sql: 'SELECT TEXT, EMPTY FROM L.T;' });
  assert.equal(typeof query, 'string');
  assert.deepEqual(result.rows, [{ TEXT: 'ไทย', EMPTY: null }]);
  assert.equal(result.truncated, false);
});

test('preserves SQL error details, empty results and JSON-safe bigint', async () => {
  const failure = Object.assign(new Error('Table not found'), { sqlstate: '42704', sqlcode: -204 });
  const result = await runSqlQuery(connection(async () => { throw failure; }), { sql: 'SELECT * FROM L.MISSING' });
  assert.equal(result.success, false);
  assert.deepEqual(result.error, { message: 'Table not found', sqlState: '42704', sqlCode: -204 });
  const empty = await runSqlQuery(connection(async () => []), { sql: 'SELECT * FROM L.T' });
  assert.deepEqual(empty.rows, []);
  assert.deepEqual(empty.columns, []);
  assert.equal(empty.truncated, false);
  const big = await runSqlQuery(connection(async () => [{ N: 9007199254740993n }]), { sql: 'SELECT N FROM L.T' });
  assert.equal(big.rows[0].N, '9007199254740993');
});

test('bounds response bytes and flags omitted wide rows', async () => {
  const result = await runSqlQuery(connection(async () => [{ X: 'a'.repeat(150000) }, { X: 'b'.repeat(150000) }]), { sql: 'SELECT X FROM L.T' });
  assert.equal(result.rowCount, 1);
  assert.equal(result.truncationReason, 'responseSize');
  const oversized = await runSqlQuery(connection(async () => [{ X: 'a'.repeat(210000) }]), { sql: 'SELECT X FROM L.T' });
  assert.equal(oversized.rowCount, 0);
  assert.equal(oversized.truncated, true);
});

test('checks cancellation/connection before dispatch and after success or SQL error', async () => {
  let calls = 0;
  await assert.rejects(runSqlQuery(connection(async () => { calls++; return []; }), { sql: 'SELECT 1' }, () => { throw new Error('cancelled'); }), /cancelled/);
  assert.equal(calls, 0);
  for (const failed of [false, true]) {
    let checks = 0;
    await assert.rejects(runSqlQuery(connection(async () => { if (failed) throw new Error('SQL failed'); return []; }),
      { sql: 'SELECT 1' }, () => { if (++checks === 2) throw new Error('connection changed'); }), /connection changed/);
  }
});

test('manifest exposes exactly the SQL tool schema and includes its runtime module', () => {
  const p = require('../package.json');
  const tool = p.contributes.languageModelTools.find(t => t.toolReferenceName === 'ibmiRunSql');
  assert.equal(tool.name, 'ibmi-agent-bridge_runSql');
  assert.equal(tool.inputSchema.properties.maxRows.maximum, 1000);
  assert.ok(p.files.includes('sql-query.js'));
});

test('extension activation registers the SQL tool alongside every existing tool', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const path = require('node:path');
  const { createRequire } = require('node:module');
  const localRequire = createRequire(path.resolve(__dirname, '../extension.js'));
  const tools = new Map();
  const db = connection(async () => [{ N: 1 }]);
  const fake = {
    StatusBarAlignment:{Left:1},window:{createStatusBarItem:()=>({show(){}}),createOutputChannel:()=>({appendLine(){}})},
    extensions: { getExtension: () => ({ exports: { instance: { getConnection: () => db } } }) },
    lm: { registerTool: (name, tool) => { tools.set(name, tool); return { dispose() {} }; } },
    workspace: { registerTextDocumentContentProvider: () => ({ dispose() {} }) },
    commands: { registerCommand: () => ({ dispose() {} }) },
    LanguageModelTextPart: class { constructor(value) { this.value = value; } },
    LanguageModelToolResult: class { constructor(content) { this.content = content; } },
    CancellationError: class extends Error {}
  };
  const sandbox = { module: { exports: {} }, require: name => name === 'vscode' ? fake : localRequire(name), TextDecoder, URLSearchParams };
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../extension.js'), 'utf8'), sandbox);
  sandbox.module.exports.activate({ subscriptions: [] });
  const manifest = require('../package.json');
  assert.deepEqual([...tools.keys()].sort(), manifest.contributes.languageModelTools.map(t => t.name).sort());
  const response = await tools.get('ibmi-agent-bridge_runSql').invoke({ input: { sql: 'SELECT N FROM L.T' } }, { isCancellationRequested: false });
  assert.deepEqual(JSON.parse(response.content[0].value).rows, [{ N: 1 }]);
  await assert.rejects(tools.get('ibmi-agent-bridge_runSql').invoke({ input: { sql: 'SELECT N FROM L.T' } }, { isCancellationRequested: true }), fake.CancellationError);
});
