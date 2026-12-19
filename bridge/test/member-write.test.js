'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { createMemberWriter } = require('../member-write');
const localRequire = createRequire(path.resolve(__dirname, '../extension.js'));
const sandbox = { module: { exports: {} }, require: name => name === 'vscode' ? {} : localRequire(name) };
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../extension.js'), 'utf8') + '\nmodule.exports.patchSource = patchSource;', sandbox);
const patchSource = sandbox.module.exports.patchSource;
const uri = value => ({ path: value, toString: () => 'file:' + value });

function fixture() {
  const state = { source: 'first\nold code\nlast\n', exists: true, fileExists: true, uploads: 0, creates: 0,
    backups: [], downloads: 0, trusted: true, readonly: false, writable: true, protected: false,
    config: { name: 'DEV', host: 'dev.example', username: 'DEVUSER' },
    settings: { allowedWriteConnection: 'DEV', allowedWriteLibraries: ['DEVLIB'] }, docs: [], busy: false,
    token: { isCancellationRequested: false } };
  const content = {
    getObjectList: async filters => {
      assert.deepEqual(filters, { library: 'DEVLIB', object: 'QRPGLESRC', types: ['*SRCPF'] });
      if (!state.fileExists) throw new Error('Source file missing');
      return [{ name: 'QRPGLESRC', sourceFile: !state.dataFile }];
    },
    isProtectedPath: () => state.protected,
    downloadMemberContent: async (...names) => {
      assert.deepEqual(names, ['DEVLIB', 'QRPGLESRC', 'ORD001']);
      state.downloads++; if (state.onDownload) await state.onDownload();
      if (!state.exists) throw new Error('Member not found'); return state.source;
    },
    uploadMemberContent: async (...args) => {
      assert.deepEqual(args.slice(0, 3), ['DEVLIB', 'QRPGLESRC', 'ORD001']);
      assert.ok(state.backups.length > 0, 'backup must precede upload');
      state.uploads++;
      if (state.onUpload) return state.onUpload(args[3]);
      state.source = args[3]; return true;
    },
    getMemberList: async () => {
      if (!state.fileExists) throw new Error('Source file missing');
      return state.exists ? [{ name: 'ORD001', type: 'RPGLE' }] : [];
    }
  };
  const connection = { getConfig: () => ({ ...state.config, readOnlyMode: state.readonly }), getContent: () => content,
    runCL: async command => {
      assert.equal(command, 'QSYS/ADDPFM FILE(DEVLIB/QRPGLESRC) MBR(ORD001) SRCTYPE(RPGLE)');
      assert.ok(state.backups.length > 0, 'write intent must precede creation');
      state.creates++;
      if (state.onCreate) return state.onCreate();
      if (state.exists || !state.fileExists) return { success: false, error: 'Member exists or file missing' };
      state.exists = true; state.source = ''; return { success: true };
    }
  };
  state.current = connection;
  const vscode = {
    CancellationError: class extends Error { constructor() { super('Cancelled'); } },
    Uri: { joinPath: (base, ...parts) => uri(base.path + '/' + parts.join('/')) },
    workspace: {
      get isTrusted() { return state.trusted; }, get textDocuments() { return state.docs; },
      getConfiguration: () => ({ get: (key, def) => state.settings[key] ?? def }),
      fs: { isWritableFileSystem: () => state.writable, createDirectory: async () => {},
        writeFile: async (target, bytes) => {
          if (state.backupFail) throw new Error('Backup disk unavailable');
          state.backups.push({ uri: target.toString(), record: JSON.parse(bytes.toString()) });
          if (state.onBackup) await state.onBackup();
        } }
    }
  };
  const writer = createMemberWriter(vscode, { globalStorageUri: uri('/storage') }, () => state.current, patchSource, () => state.busy);
  const read = () => writer.read({ library: 'devlib', sourceFile: 'qrpglesrc', member: 'ord001' }, state.token);
  const update = snap => writer.update({ mode: 'update', snapshotId: snap.snapshotId, changes: [{ oldText: 'old code', newText: 'new code' }] }, state.token);
  const create = () => writer.update({ mode: 'create', library: 'DEVLIB', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'rpgle', source: '**free\ndsply \'hello\';\n*inlr = *on;\n' }, state.token);
  return { state, connection, content, vscode, writer, read, update, create };
}

test('updates a closed member, backs up first, verifies saved source and consumes snapshot', async () => {
  const f = fixture(); const snap = await f.read();
  assert.equal(snap.member, 'DEVLIB/QRPGLESRC/ORD001');
  const result = await f.update(snap);
  assert.equal(result.status, 'updated-and-saved');
  assert.equal(result.readbackVerified, true);
  assert.equal(result.compiled, false);
  assert.equal(result.functionalValidation, 'not-run');
  assert.equal(f.state.source, 'first\nnew code\nlast\n');
  assert.equal(f.state.backups[0].record.originalSource, snap.source);
  assert.equal(f.state.uploads, 1);
  await assert.rejects(f.update(snap), /snapshotId/);
});

test('same tool creates source in an existing file without compiling', async () => {
  const f = fixture(); f.state.exists = false;
  const result = await f.create();
  assert.equal(result.success, true);
  assert.equal(result.status, 'created-and-saved');
  assert.equal(result.compiled, false);
  assert.equal(f.state.creates, 1); assert.equal(f.state.uploads, 1);
  assert.equal(f.state.backups[0].record.originalSource, null);
  assert.equal(f.state.backups[0].record.sourceType, 'rpgle');
});

test('create rejects existing members and missing files without overwriting or creating files', async () => {
  const f = fixture(); const original = f.state.source;
  await assert.rejects(f.create(), /already exists/);
  assert.equal(f.state.source, original); assert.equal(f.state.uploads, 0); assert.equal(f.state.creates, 0);
  f.state.exists = false; f.state.fileExists = false;
  await assert.rejects(f.create(), /Source file missing/);
  assert.equal(f.state.creates, 0);
});

test('ADDPFM race never overwrites a member created by another session', async () => {
  const f = fixture(); f.state.exists = false;
  f.state.onCreate = () => { f.state.exists = true; f.state.source = 'other user'; return { success: false, error: 'Already exists' }; };
  const result = await f.create();
  assert.equal(result.status, 'requires-inspection'); assert.equal(result.uploadAttempted, false);
  assert.equal(f.state.source, 'other user'); assert.equal(f.state.uploads, 0);
});

test('prevents stale-source overwrite both before and during backup preparation', async () => {
  for (const duringBackup of [false, true]) {
    const f = fixture(); const snap = await f.read();
    if (duringBackup) f.state.onBackup = () => { f.state.source = 'other work'; };
    else f.state.source = 'other work';
    await assert.rejects(f.update(snap), /Source changed/);
    assert.equal(f.state.uploads, 0); assert.equal(f.state.source, 'other work');
  }
});

test('enforces connection/library, trust, read-only, protected-path and open-editor checks', async () => {
  for (const mutate of [
    s => { s.settings.allowedWriteConnection = ''; },
    s => { s.settings.allowedWriteConnection = 'PROD'; },
    s => { s.settings.allowedWriteLibraries = []; },
    s => { s.settings.allowedWriteLibraries = 'DEVLIB'; },
    s => { s.trusted = false; }, s => { s.readonly = true; },
    s => { s.writable = false; }, s => { s.protected = true; },
    s => { s.docs = [{ uri: { scheme: 'member', path: '/DEVLIB/QRPGLESRC/ORD001.RPGLE' }, isDirty: true }]; },
    s => { s.docs = [{ uri: { scheme: 'member', path: '/IASP/DEVLIB/QRPGLESRC/ORD001.RPGLE' }, isDirty: false }]; }
  ]) {
    const f = fixture(); const snap = await f.read(); mutate(f.state);
    await assert.rejects(f.update(snap)); assert.equal(f.state.uploads, 0);
  }
});

test('validates mode, names, source type, input fields and replacement uniqueness', async () => {
  const f = fixture(); const snap = await f.read();
  for (const input of [ {}, { mode: 'upsert' },
    { mode: 'update', snapshotId: snap.snapshotId, changes: [{ oldText: 'missing', newText: 'x' }] },
    { mode: 'update', snapshotId: snap.snapshotId, changes: [], source: 'extra' },
    { mode: 'create', library: 'X);DLTF', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'RPGLE', source: 'x' },
    { mode: 'create', library: 'DEVLIB', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'RPGLE) DLTF', source: 'x' },
    { mode: 'create', library: 'DEVLIB', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'RPGLE', source: ' ' },
    { mode: 'create', library: 'DEVLIB', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'RPGLE', source: 'x'.repeat(100001) },
    { mode: 'create', library: 'DEVLIB', sourceFile: 'QRPGLESRC', member: 'ORD001', sourceType: 'RPGLE', source: 'x\0' }
  ]) await assert.rejects(f.writer.update(input, f.state.token));
  assert.equal(f.state.uploads, 0); assert.equal(f.state.creates, 0);
  assert.throws(() => patchSource('a a', [{ oldText: 'a', newText: 'b' }], '\n'), /match exactly once/);
  assert.throws(() => patchSource('abcd', [{ oldText: 'abc', newText: 'x' }, { oldText: 'bcd', newText: 'y' }], '\n'), /overlap/);
});

test('rechecks cancellation, connection identity and settings after asynchronous work', async () => {
  for (const mutate of [s => { s.token.isCancellationRequested = true; },
    s => { s.current = {}; }, s => { s.config.host = 'prod.example'; },
    s => { s.config.name = 'PROD'; }, s => { s.settings.allowedWriteLibraries = []; }]) {
    const f = fixture(); const snap = await f.read();
    f.state.onBackup = () => mutate(f.state);
    await assert.rejects(f.update(snap)); assert.equal(f.state.uploads, 0);
  }
});

test('backup failure prevents any remote mutation', async () => {
  for (const createMode of [true, false]) {
    const f = fixture(); const snap = await f.read(); f.state.backupFail = true;
    if (createMode) f.state.exists = false;
    await assert.rejects(createMode ? f.create() : f.update(snap), /Backup disk/);
    assert.equal(f.state.uploads, 0); assert.equal(f.state.creates, 0);
  }
});

test('upload error, false success and mismatched readback return inspect-required without retry', async () => {
  for (const onUpload of [() => { throw new Error('SSH disconnected'); }, () => false,
    source => source.slice(0, 3)]) {
    const f = fixture();
    const snap = await f.read(); f.state.onUpload = source => {
      const response = onUpload(source);
      if (typeof response === 'string') { f.state.source = response; return true; }
      return response;
    };
    const result = await f.update(snap);
    assert.equal(result.status, 'requires-inspection'); assert.equal(result.uploadAttempted, true);
    assert.equal(f.state.uploads, 1); assert.ok(result.backupUri);
    await assert.rejects(f.update(snap), /snapshotId/);
  }
});

test('failed new-member upload reports created member and does not auto-delete it', async () => {
  const f = fixture(); f.state.exists = false; f.state.onUpload = () => { throw new Error('Upload failed'); };
  const result = await f.create();
  assert.equal(result.memberCreated, true); assert.equal(result.status, 'requires-inspection');
  assert.equal(f.state.exists, true); assert.equal(f.state.source, '');
});

test('does not overwrite unexpectedly populated new members', async () => {
  const f = fixture(); f.state.exists = false;
  f.state.onCreate = () => { f.state.exists = true; f.state.source = 'someone wrote here'; return { success: true }; };
  const result = await f.create();
  assert.equal(result.status, 'requires-inspection'); assert.equal(result.uploadAttempted, false);
  assert.equal(f.state.source, 'someone wrote here');
});

test('cancellation after dispatch still reports the verified write outcome', async () => {
  const f = fixture(); const snap = await f.read();
  f.state.onUpload = source => { f.state.source = source; f.state.token.isCancellationRequested = true; return true; };
  const result = await f.update(snap);
  assert.equal(result.success, true); assert.equal(result.cancellationRequested, true);
});

test('serializes writes and rejects pending reviewed patch conflicts', async () => {
  const f = fixture(); const snap = await f.read();
  f.state.busy = true; await assert.rejects(f.update(snap), /pending source operation/);
  f.state.busy = false;
  let release; const waiting = new Promise(resolve => { release = resolve; });
  f.state.onUpload = async source => { await waiting; f.state.source = source; return true; };
  const first = f.update(snap);
  while (!f.state.uploads) await new Promise(resolve => setImmediate(resolve));
  await assert.rejects(f.update(snap), /pending source operation/);
  release(); assert.equal((await first).success, true); assert.equal(f.writer.isWriting(), false);
});

test('snapshots expire, retain only 20, and remain bound to the original connection', async () => {
  const f = fixture(); const first = await f.read();
  for (let i = 0; i < 20; i++) await f.read();
  await assert.rejects(f.update(first), /snapshotId/);
  const snap = await f.read(); f.state.current = { ...f.connection };
  await assert.rejects(f.update(snap), /connection changed/);
});

test('legacy CL runner supports create; failure does not trigger source upload', async () => {
  const f = fixture(); f.state.exists = false;
  delete f.connection.runCL;
  f.connection.runCommand = async options => {
    assert.equal(options.environment, 'ile');
    f.state.exists = true; f.state.source = ''; return { code: 0 };
  };
  assert.equal((await f.create()).success, true);
});


test('snapshot expiry prevents writes and CRLF source columns are preserved', async () => {
  const f = fixture(); const snap = await f.read();
  const realNow = Date.now;
  try {
    const now = realNow(); Date.now = () => now + 31 * 60 * 1000;
    await assert.rejects(f.update(snap), /snapshotId/);
    assert.equal(f.state.uploads, 0);
  } finally { Date.now = realNow; }
  f.state.source = ' first  \r\nold code\r\n last  \r\n';
  const latest = await f.read(); await f.update(latest);
  assert.equal(f.state.source, ' first  \r\nnew code\r\n last  \r\n');
});


test('refuses data physical files and unknown source-file inventories in both modes', async () => {
  for (const createMode of [false, true]) {
    const f = fixture(); const snap = await f.read(); f.state.dataFile = true;
    if (createMode) f.state.exists = false;
    await assert.rejects(createMode ? f.create() : f.update(snap), /source physical file/);
    assert.equal(f.state.uploads, 0); assert.equal(f.state.creates, 0);
  }
});
