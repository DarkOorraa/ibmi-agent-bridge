const {test}=require('node:test'),assert=require('node:assert/strict');
const {createInvestigator}=require('../incident');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
function rig(opts={}) {
 const events=[],cfg={allowedWriteLibraries:['DEVLIB'],allowedWriteConnection:'DEV',allowedCallPrograms:['DEVLIB/AIMON04'],...opts.cfg};
 const vscode={workspace:{isTrusted:true,getConfiguration:()=>({get:(k,d)=>cfg[k]??d})}};
 const conn={getConfig:()=>({name:'DEV'}),runCommand:async({command})=>{
   const act=command.startsWith('QSYS/SNDSMTPEMM ')?'MAIL':command.match(/PARM\('(\w+)'/)[1];events.push(act);
   if(opts.fail===act)throw Error('lost');
   return {code:0};
 },runSQL:async sql=>{
   events.push(sql);
   if(sql.includes('MONQUEUE')){
    if(opts.empty)return [];
    const rows=['J000000002','S000000001'].map(MBR=>({MBR,INCIDENT:'J000000002',JOBINFO:'READY'}));
    if(opts.bad)rows[1].MBR="S1;DELETE";
    return sql.includes('WHERE')?rows:rows.slice(0,1);
   }
   if(opts.noLog)return [];
   if(opts.page&&sql.includes('J000000002')&&!sql.includes('WHERE'))return Array.from({length:81},(_,i)=>({LINE_NO:81-i,LOGTEXT:'row'}));
   return [{LINE_NO:1,LOGTEXT:'diagnostic'}];
 }};
 return {events,cfg,run:createInvestigator(vscode,{globalStorageUri:{fsPath:opts.root}},()=>conn,opts.save)};
}
test('list without CALL, claim blocked without permission',async()=>{
 const {run,events}=rig({cfg:{incidentLibrary:'DEVLIB',allowedCallPrograms:[]}});
 await run({action:'list'});await assert.rejects(run(),/allowedCallPrograms/);assert.equal(events.length,1);
});
test('wrong connection or malformed filter never runs SQL',async()=>{
 for(const cfg of [{allowedWriteConnection:'OTHER'},{}]){
 const {run,events}=rig({cfg});await assert.rejects(run({incident:"J123';--"}));assert.equal(events.length,0)}
});
test('no incident or untrusted member cannot trigger CALL',async()=>{
 assert.equal((await rig({empty:true}).run()).status,'empty');
 const {run,events}=rig({bad:true});await assert.rejects(run(),/metadata/);assert(!events.includes('CLAIM'));
});
test('claim and read both logs, page, renew, save once, then complete',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'bridge-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const {run,events}=rig({root,page:true});
 const {sessionId,logs}=await run();assert.equal(logs.length,2);assert.equal(logs[0].lines[0][0],2);
 assert(!events.includes('DONE'));
 const r=await run({action:'more',sessionId,member:'J000000002'});assert(!r.more);assert.match(events.at(-1),/RRN\(L\)<2/);
 assert.equal((await run({action:'renew',sessionId})).status,'renewed');
 const out=await run({action:'complete',sessionId,brief:'sample analysis'});
 assert.equal(out.status,'done');assert.equal(JSON.parse(await fs.readFile(out.saved)).brief,'sample analysis');
 assert.deepEqual(events.slice(-4),['RENEW','RENEW','DONE','DONE']);
 await assert.rejects(run({action:'complete',sessionId,brief:'again'}));
});
test('lost claim or missing data never marks done or retries',async()=>{
 for(const opts of [{fail:'CLAIM'},{noLog:true}]){
 const {run,events}=rig(opts);assert.equal((await run()).status,'incomplete');assert.equal(events.filter(x=>x==='CLAIM').length,1);assert(!events.includes('DONE'))}
});
test('missing brief, lost renewal or storage failure leaves queue unfinished',async()=>{
 for(const fail of ['RENEW','save']){
 const {run,events}=rig({fail,save:async()=>{throw Error('storage')}});
 const {sessionId}=await run({incident:'J000000002'});
 assert.equal((await run({action:'complete',sessionId})).status,'incomplete');
 assert.equal((await run({action:'complete',sessionId,brief:'analysis'})).status,'incomplete');assert(!events.includes('DONE'))}
});
test('uncertain DONE reports already saved file without retry',async()=>{
 const {run,events}=rig({fail:'DONE',save:async()=>'/brief'});
 const {sessionId}=await run();const out=await run({action:'complete',sessionId,brief:'analysis'});
 assert.equal(out.saved,'/brief');assert.equal(out.uncertain.action,'DONE');assert.equal(events.filter(e=>e==='DONE').length,1)
});
test('mail accepts one configured address, no CL injection, no excessive note',()=>{
 const {makeMail}=require('../mail');
 for(const to of ['bad','user@example.org\n','a@b.c,c@d.e',"x')@b.c"])assert.throws(()=>makeMail(to,'J000000002','test'));
 assert.throws(()=>makeMail('ops@example.org','J000000002','a'.repeat(5001)));
 const cmd=makeMail('ops@example.org','J000000002',"can't\n&X","plain");
 assert.equal(cmd,"QSYS/SNDSMTPEMM RCP(('ops@example.org' *PRI)) SUBJECT('AIMON | J000000002 | Incident investigation') NOTE('can''t | X')");
});
test('one mail only after storage and all DONE operations',async()=>{
 for(const fail of [undefined,'DONE','MAIL']){
  const {run,events}=rig({cfg:{incidentEmailTo:'ops@example.org'},fail,save:async()=>{events.push('SAVE');return '/brief'}});
  const {sessionId,emailEnabled}=await run();
  assert.ok(emailEnabled);assert(!events.includes('MAIL'));
  const out=await run({action:'complete',sessionId,brief:'analysis'});
  if(fail==='DONE')assert(!events.includes('MAIL'));
  else {assert.deepEqual(events.slice(-4),['SAVE','DONE','DONE','MAIL']);assert.equal(out.email,fail?'unknown':'submitted')}
  await assert.rejects(run({action:'complete',sessionId,brief:'repeat'}));
 }
});
test('recipient cannot come from tool input or change mid-session',async()=>{
 const {run,cfg,events}=rig();await assert.rejects(run({to:'a@example.org'}));
 const {sessionId}=await run();cfg.incidentEmailTo='a@example.org';
 const out=await run({action:'complete',sessionId,brief:'example'});
 assert.equal(out.status,'incomplete');assert(!events.includes('DONE'));assert(!events.includes('MAIL'));
});
test('HTML sections, evidence and literal line breaks',()=>{
 const cmd=require('../mail').makeMail('ops@example.org','J000000002','Summary: Job X\nEvidence: Line 1\nLine 2\nRecovery: Check file');
 assert.match(cmd,/CONTENT\(\*HTML\)$/);assert.match(cmd,/Line 1<br>Line 2/);assert.match(cmd,/RECOVERY/);assert(!cmd.includes('\n'));
});
test('HTML escapes injected markup and quotes',()=>{
 const cmd=require('../mail').makeMail('ops@example.org','J000000002',"Summary: <img src=x> & $X 'abc'");
 assert(!cmd.includes('<img'));assert.match(cmd,/&#60;img/);assert(cmd.includes("''abc''"));
});
test('compact layout preserves long text and rejects overflow',()=>{
 const m=require('../mail');const cmd=m.makeMail('ops@example.org','J000000002','a'.repeat(4300));
 assert(!cmd.includes('<table'));assert(cmd.includes('a'.repeat(4300)));assert.throws(()=>m.makeMail('ops@example.org','J000000002','<'.repeat(2000)));
});
test('table layout separates evidence and hypotheses',()=>{
 const html=require('../mail').formatHtml('J000000002','Job: TEST\nRoot program: A\nFailed program: B\nDEV data: sample\nVerify on PROD: check records');
 assert.match(html,/Root program.*Failed program.*DEV observations.*cannot confirm production data.*Verify on PROD/);
 assert(!html.includes('SFTP'));
});
test('ordered call chain and repeated transfers',()=>{
 const html=require('../mail').formatHtml('J000000002','Call: A | B | 12 | PROD L7\nCall: B | C | 14 | DEV inferred\nSFTP: GET | OK | S1\nSFTP: PUT | Failed | S2');
 assert.match(html,/PROD L7.*DEV inferred.*GET.*PUT/);
});
test('unknown evidence remains unknown without added calls',()=>{
 const html=require('../mail').formatHtml('J000000002','Root cause: Unknown\nEvidence: CPF1164 only');
 assert.match(html,/Unknown/);assert(!html.includes('Program calls'));
});
test('malformed cells stay escaped and never become tags',()=>{
 const html=require('../mail').formatHtml('J000000002','Call: <script> | B\nSFTP: A | <b>x | C');
 assert(!html.includes('<script>'));assert(!html.includes('<b>x'));assert.match(html,/colspan/);
});
