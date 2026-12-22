'use strict';

const vscode = require('vscode');
const { randomUUID } = require('node:crypto');
const { createSourceSearch, objectName } = require('./source-search');
const { findEndedJobs } = require('./job-search');
const { runSqlQuery } = require('./sql-query');
const { createMemberWriter } = require('./member-write');

const ibmiId = 'halcyontechltd.code-for-ibmi';
const previewScheme = 'ibmi-agent-preview';
const maxSourceLength = 100000;

function getConnection() {
  const connection = vscode.extensions.getExtension(ibmiId)?.exports?.instance?.getConnection();
  if (!connection) throw new Error('Connect to IBM i in Code for IBM i first.');
  return connection;
}

function checkSource(source) {
  if (typeof source !== 'string' || source.length > maxSourceLength) {
    throw new Error('This version supports source members up to 100,000 characters.');
  }
  return source;
}

function activeMember() {
  const document = vscode.window.activeTextEditor?.document;
  if (document?.uri.scheme !== 'member') {
    throw new Error('Open and select a source member from Code for IBM i Object Browser.');
  }
  return document;
}

function memberNames(uri) {
  const parts = uri.path.replace(/^\//, '').split('/');
  if (parts.length !== 3) {
    throw new Error('Patch proposals support standard LIBRARY/SOURCEFILE/MEMBER source paths.');
  }
  const names = [parts[0], parts[1], parts[2].split('.')[0]].map(name => name.toUpperCase());
  if (!names.every(name => objectName.test(name))) throw new Error('Invalid IBM i member path.');
  return names;
}

function checkEditTarget(connection, document) {
  if (getConnection() !== connection) throw new Error('The IBM i connection changed.');
  const [library] = memberNames(document.uri);
  const config = connection.getConfig();
  const settings = vscode.workspace.getConfiguration('ibmiAgentBridge');
  const libraries = settings.get('allowedWriteLibraries', []);
  const allowedConnection = settings.get('allowedWriteConnection', '');
  if (!allowedConnection || config.name !== allowedConnection ||
      !libraries.some(name => name.toUpperCase() === library)) {
    throw new Error('Set the exact DEV connection name and allowed DEV libraries in IBM i Agent Bridge user settings.');
  }
  if (config.readOnlyMode || new URLSearchParams(document.uri.query).get('readonly') === 'true' ||
      vscode.workspace.fs.isWritableFileSystem(document.uri.scheme) === false) {
    throw new Error('The IBM i member or connection is read-only.');
  }
  if (vscode.workspace.getConfiguration('files', document.uri).get('autoSave') !== 'off') {
    throw new Error('Turn off Files: Auto Save before applying a patch. Save manually after reviewing it.');
  }
}

const normalize = text => text.replace(/\r\n/g, '\n');

function patchSource(source, changes, eol) {
  if (!Array.isArray(changes) || changes.length < 1 || changes.length > 20) {
    throw new Error('Provide between 1 and 20 replacements.');
  }
  const adapt = value => normalize(value).replace(/\n/g, eol);
  const edits = changes.map(({ oldText, newText }) => {
    if (typeof oldText !== 'string' || !oldText || typeof newText !== 'string') {
      throw new Error('Each replacement needs non-empty oldText and string newText.');
    }
    const before = adapt(oldText);
    const after = adapt(newText);
    const start = source.indexOf(before);
    if (start < 0 || source.indexOf(before, start + 1) >= 0 || before === after) {
      throw new Error('Each oldText must match exactly once and differ from newText. Include more surrounding lines if needed.');
    }
    return { start, end: start + before.length, after };
  }).sort((left, right) => right.start - left.start);

  let result = source;
  let boundary = source.length;
  for (const { start, end, after } of edits) {
    if (end > boundary) throw new Error('Replacements must not overlap.');
    result = result.slice(0, start) + after + result.slice(end);
    boundary = start;
  }
  return { edits, result: checkSource(result) };
}

function toolResult(value) {
  return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify(value))]);
}

async function remoteText(document) {
  const bytes = await vscode.workspace.fs.readFile(document.uri);
  return checkSource(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

function activate(context) {
  context.subscriptions.push(vscode.commands.registerCommand('ibmiAgentBridge.previewRunbook',async()=>{
    const dir=vscode.workspace.getConfiguration('ibmiAgentBridge').get('runbookDirectory','');
    if(!dir)return vscode.window.showWarningMessage('Set ibmiAgentBridge.runbookDirectory first.');
    const job=await vscode.window.showInputBox({prompt:'IBM i job name'});
    if(!job)return;
    const r=await require('./runbook').lookup(dir,'READY '+job.trim());
    const doc=await vscode.workspace.openTextDocument({language:'json',content:JSON.stringify(r,null,2)});
    await vscode.window.showTextDocument(doc);
  }));
  let snapshot;
  let pending;
  let applying = false;
  let proposing = false;

  const register = (name, invoke) => context.subscriptions.push(
    vscode.lm.registerTool(name, {
      async invoke(options, token) {
        if (token.isCancellationRequested) throw new vscode.CancellationError();
        return toolResult(await invoke(options.input, token));
      }
    })
  );

  context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider(previewScheme, {
    provideTextDocumentContent(uri) {
      if (!pending || uri.authority !== pending.id) return '';
      return uri.path.startsWith('/before/') ? pending.source : pending.result;
    }
  }));

  register('ibmi-agent-bridge_readActive', () => {
    const connection = getConnection();
    const document = activeMember();
    const source = checkSource(document.getText());
    snapshot = { id: randomUUID(), connection, document, version: document.version, source };
    return { snapshotId: snapshot.id, member: document.uri.path, source };
  });

  const memberWriter = createMemberWriter(vscode, context, getConnection, patchSource, () => Boolean(pending || applying || proposing));

  register('ibmi-agent-bridge_updateMember', (input, token) => memberWriter.update(input, token));

  register('ibmi-agent-bridge_readMember', async (input, token) => {
    return memberWriter.read(input, token);
  });

  const investigate = require('./incident').createInvestigator(vscode, context, getConnection);
  register('ibmi-agent-bridge_investigateIncident', (input, token) => investigate(input, token));
  require('./monitor').installMonitor(vscode, context, getConnection, investigate);

  register('ibmi-agent-bridge_runCommand', (input, token) =>
    require('./command').run(vscode, getConnection, input, token));

  const search = createSourceSearch(vscode, getConnection);
  register('ibmi-agent-bridge_findMembers', (input, token) => search('member', input, token));
  register('ibmi-agent-bridge_findReferences', (input, token) => search('identifier', input, token));

  register('ibmi-agent-bridge_findEndedJobs', async (input, token) => {
    const connection = getConnection();
    const settings = vscode.workspace.getConfiguration('ibmiAgentBridge');
    const users = settings.get('batchJobUsers', {});
    const zones = settings.get('batchJobSystemTimeZones', {});
    const result = await findEndedJobs(connection, users, input ?? {}, zones);
    if (token.isCancellationRequested) throw new vscode.CancellationError();
    if (getConnection() !== connection) throw new Error('The IBM i connection changed.');
    return result;
  });

  register('ibmi-agent-bridge_runSql', async (input, token) => {
    const connection = getConnection();
    return runSqlQuery(connection, input, () => {
      if (token.isCancellationRequested) throw new vscode.CancellationError();
      if (getConnection() !== connection) throw new Error('The IBM i connection changed. Retry on the intended connection.');
    });
  });

  function checkSnapshot(target) {
    checkEditTarget(target.connection, target.document);
    if (target.document.isClosed || target.document.isDirty ||
        target.document.version !== target.version || target.document.getText() !== target.source) {
      throw new Error('The member changed, was closed, or has unsaved edits. Open a clean member and read it again.');
    }
  }

  register('ibmi-agent-bridge_proposePatch', async (input, token) => {
    if (pending || applying || proposing || memberWriter.isWriting()) throw new Error('Finish or discard the current patch first.');
    const target = snapshot;
    if (!target || input.snapshotId !== target.id) throw new Error('Read the active member again to obtain a current snapshot ID.');
    checkSnapshot(target);
    const { document, source } = target;
    const { edits, result } = patchSource(source, input.changes, document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n');
    const id = randomUUID();
    const filename = document.uri.path.split('/').pop();
    const before = vscode.Uri.from({ scheme: previewScheme, authority: id, path: '/before/' + filename });
    const after = vscode.Uri.from({ scheme: previewScheme, authority: id, path: '/after/' + filename });
    proposing = true;
    try {
      const remote = await remoteText(document);
      if (token.isCancellationRequested) throw new vscode.CancellationError();
      checkSnapshot(target);
      if (normalize(remote) !== normalize(source)) {
        throw new Error('The saved member differs from the editor. Reopen it from IBM i and retry.');
      }
      pending = { ...target, id, edits, result };
      try {
        await vscode.commands.executeCommand('vscode.diff', before, after, 'IBM i patch review — ' + document.uri.path);
      } catch (error) {
        pending = undefined;
        throw error;
      }
      return { status: 'preview opened', nextStep: 'Ask the user to review the diff and run IBM i Agent Bridge: Apply Reviewed Patch or Discard Patch.' };
    } finally {
      proposing = false;
    }
  });

  context.subscriptions.push(vscode.commands.registerCommand('ibmiAgentBridge.apply', async () => {
    if (applying || proposing || memberWriter.isWriting()) return;
    const target = pending;
    if (!target) return vscode.window.showInformationMessage('No IBM i patch is pending.');
    applying = true;
    try {
      checkSnapshot(target);
      const confirmed = await vscode.window.showWarningMessage(
        'Apply the reviewed patch to ' + target.document.uri.path + '? Save manually to write to IBM i.',
        { modal: true }, 'Apply Patch'
      );
      if (confirmed !== 'Apply Patch') return;
      checkSnapshot(target);
      const remote = await remoteText(target.document);
      checkSnapshot(target);
      if (normalize(remote) !== normalize(target.source)) throw new Error('The source changed on IBM i. Reopen it and generate a new patch.');
      const edit = new vscode.WorkspaceEdit();
      for (const { start, end, after } of target.edits) {
        edit.replace(target.document.uri, new vscode.Range(target.document.positionAt(start), target.document.positionAt(end)), after);
      }
      if (!await vscode.workspace.applyEdit(edit)) throw new Error('VS Code could not apply the edit to the member.');
      pending = undefined;
      snapshot = undefined;
      await vscode.window.showTextDocument(target.document);
      void vscode.window.showInformationMessage('Patch applied to editor. Review and press Ctrl+S to save to IBM i.');
    } catch (error) {
      void vscode.window.showErrorMessage(error.message);
    } finally {
      applying = false;
    }
  }));

  context.subscriptions.push(vscode.commands.registerCommand('ibmiAgentBridge.discard', () => {
    if (applying || proposing || memberWriter.isWriting()) return;
    pending = undefined;
    snapshot = undefined;
    void vscode.window.showInformationMessage('IBM i patch discarded.');
  }));
}

module.exports = { activate };
