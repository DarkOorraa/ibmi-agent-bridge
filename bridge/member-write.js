'use strict';

const { createHash, randomUUID } = require('node:crypto');
const { objectName } = require('./source-search');
const MAX_SOURCE = 100000;
const normalize = text => text.replace(/\r\n/g, '\n');
// Copy-to/from-member can add one terminal newline; do not trim source columns.
const canonical = text => normalize(text).replace(/\n$/, '');
const digest = text => createHash('sha256').update(canonical(text)).digest('hex');
const fingerprint = connection => {
  const config = connection.getConfig();
  return JSON.stringify([config.name, connection.currentHost ?? config.host, connection.currentUser ?? config.username, config.port]);
};

function namesFrom(input) {
  return ['library', 'sourceFile', 'member'].map(key => {
    const name = typeof input[key] === 'string' ? input[key].trim().toUpperCase() : '';
    if (!objectName.test(name)) throw new Error(`Invalid IBM i ${key}. Use a name of up to 10 characters.`);
    return name;
  });
}

function sourceText(source) {
  if (typeof source !== 'string' || source.length > MAX_SOURCE || source.includes('\0')) {
    throw new Error('Source must be text of at most 100,000 characters, without NUL characters.');
  }
  return source;
}

function createMemberWriter(vscode, context, getConnection, patchSource, isPatchBusy = () => false) {
  const snapshots = new Map();
  let writing = false;
  const ttlMs = 30 * 60 * 1000;

  function check(connection, identity, token, writeNames) {
    if (token?.isCancellationRequested) throw new vscode.CancellationError();
    if (getConnection() !== connection || fingerprint(connection) !== identity) throw new Error('The IBM i connection changed. Read the intended member again.');
    if (!writeNames) return;
    if (vscode.workspace.isTrusted === false) throw new Error('Trust this workspace before writing IBM i source.');
    const settings = vscode.workspace.getConfiguration('ibmiAgentBridge');
    const allowed = settings.get('allowedWriteConnection', '');
    const libraries = settings.get('allowedWriteLibraries', []);
    if (!allowed || connection.getConfig().name !== allowed || !Array.isArray(libraries) ||
        !libraries.some(lib => typeof lib === 'string' && lib.toUpperCase() === writeNames[0])) {
      throw new Error('Set the exact DEV allowedWriteConnection and allowedWriteLibraries before writing source.');
    }
    if (connection.getConfig().readOnlyMode || vscode.workspace.fs.isWritableFileSystem('member') === false) {
      throw new Error('The IBM i connection or member file system is read-only.');
    }
    const protectedPaths = connection.getConfig().protectedPaths;
    if (Array.isArray(protectedPaths) && protectedPaths.some(value => typeof value === 'string' && value.toUpperCase() === writeNames[0])) {
      throw new Error('This library is protected in Code for IBM i.');
    }
    const content = connection.getContent();
    if (typeof content.isProtectedPath === 'function' && content.isProtectedPath(writeNames.join('/'))) {
      throw new Error('This source path is protected in Code for IBM i.');
    }
    for (const doc of vscode.workspace.textDocuments ?? []) {
      if (doc.isClosed || doc.uri.scheme !== 'member') continue;
      const parts = doc.uri.path.replace(/^\//, '').split('/').slice(-3);
      if (parts.length !== 3) continue;
      parts[2] = parts[2].split('.')[0];
      if (parts.map(part => part.toUpperCase()).join('/') === writeNames.join('/')) {
        throw new Error(doc.isDirty
          ? 'The target member has unsaved editor changes. Save or discard those changes and close its editor before using direct write.'
          : 'Close the target member editor before using direct write, to avoid stale editor content. No editor is required for this tool.');
      }
    }
  }

  async function read(input, token) {
    const names = namesFrom(input);
    const connection = getConnection();
    const identity = fingerprint(connection);
    check(connection, identity, token);
    const source = sourceText(await connection.getContent().downloadMemberContent(...names));
    check(connection, identity, token);
    const now = Date.now();
    for (const [id, item] of snapshots) if (now - item.createdAt > ttlMs) snapshots.delete(id);
    while (snapshots.size >= 20) snapshots.delete(snapshots.keys().next().value);
    const snapshotId = randomUUID();
    snapshots.set(snapshotId, { names, connection, identity, source, createdAt: now });
    return { member: names.join('/'), source, snapshotId, sourceHash: digest(source), snapshotExpiresInMinutes: 30 };
  }

  async function cl(connection, command) {
    if (typeof connection.runCL === 'function') {
      const result = await connection.runCL(command);
      if (!result?.success) throw new Error(result?.error || 'IBM i rejected the member creation command.');
    } else if (typeof connection.runCommand === 'function') {
      const result = await connection.runCommand({ command, environment: 'ile', noLibList: true });
      if (result?.code !== 0) throw new Error(result?.stderr || 'IBM i rejected the member creation command.');
    } else throw new Error('This Code for IBM i connection has no CL runner for member creation.');
  }

  async function update(input, token) {
    if (writing || isPatchBusy()) throw new Error('Finish or discard the pending source operation before writing another member.');
    if (!input || !['update', 'create'].includes(input.mode)) throw new Error('mode must be update or create.');
    const fields = input.mode === 'update' ? ['mode', 'snapshotId', 'changes']
      : ['mode', 'library', 'sourceFile', 'member', 'sourceType', 'source'];
    if (Object.keys(input).some(key => !fields.includes(key))) throw new Error('Unexpected fields for the selected mode.');
    let target, result, names, connection, identity;
    if (input.mode === 'update') {
      target = snapshots.get(input.snapshotId);
      if (!target || Date.now() - target.createdAt > ttlMs) throw new Error('Read the member with ibmiReadMember again to obtain a current snapshotId.');
      ({ names, connection, identity } = target);
      const eol = target.source.includes('\r\n') ? '\r\n' : '\n';
      result = sourceText(patchSource(target.source, input.changes, eol).result);
    } else {
      names = namesFrom(input);
      connection = getConnection(); identity = fingerprint(connection);
      if (typeof input.sourceType !== 'string' || !/^[A-Z][A-Z0-9]{0,9}$/.test(input.sourceType.toUpperCase())) {
        throw new Error('sourceType must be an IBM i source type, for example RPGLE, SQLRPGLE, CLLE or DSPF.');
      }
      result = sourceText(input.source);
      if (!result.trim()) throw new Error('Provide source code for the new member.');
    }
    check(connection, identity, token, names);
    const content = connection.getContent();
    if (typeof content.uploadMemberContent !== 'function') throw new Error('This Code for IBM i version has no member upload API.');
    writing = true;
    let backupUri;
    let creationAttempted = false;
    let memberCreated = false;
    let uploadAttempted = false;
    const operationId = randomUUID();
    try {
      if (typeof content.getObjectList !== 'function') throw new Error('Source file inventory API is required before writing.');
      const sourceFiles = await content.getObjectList({ library: names[0], object: names[1], types: ['*SRCPF'] });
      check(connection, identity, token, names);
      if (!Array.isArray(sourceFiles) || !sourceFiles.some(file =>
        String(file.name).toUpperCase() === names[1] && file.sourceFile === true)) {
        throw new Error('The target must be an existing source physical file. No source write was made.');
      }
      if (target) {
        const current = sourceText(await content.downloadMemberContent(...names));
        check(connection, identity, token, names);
        if (canonical(current) !== canonical(target.source)) throw new Error('Source changed on IBM i since the snapshot. Read it again; no write was made.');
      } else {
        if (typeof content.getMemberList !== 'function') throw new Error('Member inventory API is required to create source.');
        const members = await content.getMemberList({ library: names[0], sourceFile: names[1], members: names[2] });
        check(connection, identity, token, names);
        if (!Array.isArray(members)) throw new Error('Could not verify the member inventory.');
        if (members.some(m => String(m.name).toUpperCase() === names[2])) throw new Error('Member already exists. Read it and use update mode; create never overwrites an existing member.');
      }
      if (!context.globalStorageUri) throw new Error('Persistent local backup storage is unavailable.');
      const backupDir = vscode.Uri.joinPath(context.globalStorageUri, 'member-backups');
      backupUri = vscode.Uri.joinPath(backupDir, operationId + '.json');
      await vscode.workspace.fs.createDirectory(backupDir);
      await vscode.workspace.fs.writeFile(backupUri, Buffer.from(JSON.stringify({
        version: 1, operationId, mode: input.mode, createdAt: new Date().toISOString(),
        connection: connection.getConfig().name, member: names.join('/'),
        originalSource: target ? target.source : null, originalHash: target ? digest(target.source) : null,
        intendedSource: result, intendedHash: digest(result), sourceType: input.sourceType ?? null
      }, null, 2), 'utf8'));
      check(connection, identity, token, names);
      // Re-read after backup I/O to narrow the compare/write window.
      if (target) {
        const latest = sourceText(await content.downloadMemberContent(...names));
        check(connection, identity, token, names);
        if (canonical(latest) !== canonical(target.source)) throw new Error('Source changed while preparing the backup. Read it again; no write was made.');
      } else {
        creationAttempted = true;
        await cl(connection, `QSYS/ADDPFM FILE(${names[0]}/${names[1]}) MBR(${names[2]}) SRCTYPE(${input.sourceType.toUpperCase()})`);
        memberCreated = true;
        check(connection, identity, token, names);
        const empty = sourceText(await content.downloadMemberContent(...names));
        check(connection, identity, token, names);
        if (canonical(empty) !== '') throw new Error('The newly created member contains unexpected data. No source upload was made.');
      }
      check(connection, identity, token, names);
      // Consume before dispatch: an interrupted or partially successful write must not be retried using this snapshot.
      if (target) snapshots.delete(input.snapshotId);
      uploadAttempted = true;
      const uploaded = await content.uploadMemberContent(...names, result);
      if (uploaded !== true) throw new Error('The member upload API did not confirm success.');
      // Once a remote mutation has started, finish readback even after cancellation so the caller receives its outcome.
      if (getConnection() !== connection || fingerprint(connection) !== identity) throw new Error('Connection changed after upload; saved content could not be confirmed.');
      const saved = sourceText(await content.downloadMemberContent(...names));
      if (getConnection() !== connection || fingerprint(connection) !== identity) throw new Error('Connection changed during readback; saved content could not be confirmed.');
      if (canonical(saved) !== canonical(result)) throw new Error('Readback differs from intended source (possible record truncation, CCSID conversion or concurrent edit). Inspect the member and backup; do not retry automatically.');
      return { success: true, status: input.mode === 'create' ? 'created-and-saved' : 'updated-and-saved',
        mode: input.mode, connection: connection.getConfig().name, member: names.join('/'),
        operationId, backupUri: backupUri.toString(), savedHash: digest(saved), readbackVerified: true,
        compiled: false, functionalValidation: 'not-run', cancellationRequested: Boolean(token?.isCancellationRequested),
        note: 'Source member saved. No compile or functional validation was performed. Use ibmiReadMember again before another update.' };
    } catch (error) {
      if (creationAttempted || uploadAttempted) {
        if (target) snapshots.delete(input.snapshotId);
        return { success: false, status: 'requires-inspection', mode: input.mode, member: names.join('/'),
          operationId, backupUri: backupUri?.toString(), creationAttempted, memberCreated, uploadAttempted,
          remoteState: 'must-be-checked', compiled: false, functionalValidation: 'not-run',
          error: String(error?.message ?? error),
          note: 'A remote mutation was attempted. Check the member before retrying. No automatic rollback or member deletion was performed.' };
      }
      throw error;
    } finally { writing = false; }
  }

  return { read, update, isWriting: () => writing };
}

module.exports = { createMemberWriter, canonical };
