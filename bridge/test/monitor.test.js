'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {installMonitor,inWindow}=require('../monitor');
const {createInvestigator}=require('../incident');
const {setImmediate:flush}=require('node:timers/promises');

const brief='Summary: Job stopped\nRoot cause: Unknown\nEvidence: J000000002 L5 conversion failure\nRecovery: Verify input.';
function rig(t,opts={}){
  const commands={},events=[],lines=[],bar={show(){}};
  const timers=new Map();
  t.mock.method(global,'setInterval',(fn,ms)=>{timers.set(fn,ms);return fn});
  t.mock.method(global,'clearInterval',fn=>timers.delete(fn));
  const cfg={allowedWriteConnection:'DEV',incidentLibrary:'DEVLIB',allowedWriteLibraries:['DEVLIB'],
    allowedCallPrograms:['DEVLIB/AIMON04'],incidentEmailTo:'ops@example.org',...opts.cfg};
  const pending={MBR:'J000000002',INCIDENT:'J000000002',JOBINFO:'READY TEST',LINES:1};
  let available=!opts.empty;
  const c={
    getConfig:()=>({name:'DEV'}),
    runSQL:async sql=>{
      events.push('SQL');
      if(opts.burst&&sql.includes('MONQUEUE')){
       const rows=Array.from({length:100},(_,i)=>{const id='J'+String(i+2).padStart(9,'0');return {...pending,MBR:id,INCIDENT:id}});
       return sql.includes('WHERE INCIDENT=')?rows.filter(r=>sql.includes("'"+r.INCIDENT+"'")):rows;
      }
      if(sql.includes('MONQUEUE'))return available?[pending]:[];
      if(opts.burst)return [{LINE_NO:5,LOGTEXT:'ssh: connect to host server-a port 22: Connection timed out'}];
      return [{LINE_NO:5,LOGTEXT:'conversion failure password=not-public'}];
    },
    runCommand:async({command})=>{
      const op=command.startsWith('QSYS/SNDSMTPEMM')?'MAIL':command.match(/PARM\('(\w+)'/)[1];
      events.push(op);
      if(op==='DONE')available=false;
      return {code:opts.fail===op?1:0};
    }
  };
  let live=c;
  const get=()=>live;
  const model={name:'Test',id:'mock',maxInputTokens:8192,countTokens:async()=>200,
    sendRequest:async ([p])=>{
      events.push('AI');
      a.ok(!p.includes('not-public'));
      if(p==='AIMON access check. Reply OK.')return {text:['OK']};
      if(opts.wait)await opts.wait;
      if(opts.fail==='AI')throw Error('quota');
      return {text:[opts.brief||brief]};
    }};
  const v={
    commands:{registerCommand:(key,f)=>{commands[key.split('.')[1]]=f;return {}}},
    window:{createStatusBarItem:()=>bar,createOutputChannel:()=>({appendLine:l=>lines.push(l),show(){}}),
      showQuickPick:async items=>items[0],showWarningMessage:async msg=>msg.startsWith('Apply new')?opts.apply:opts.answer||'Start without email'},
    StatusBarAlignment:{Left:1},workspace:{isTrusted:true,getConfiguration:()=>({get:(k,d)=>cfg[k]??d})},
    lm:{selectChatModels:async()=>[model]},LanguageModelChatMessage:{User:s=>s},
    CancellationTokenSource:class{token={};cancel(){this.token.isCancellationRequested=true}dispose(){}}
  };
  const state=opts.state||new Map();const ctx={languageModelAccessInformation:{canSendRequest:()=>('permission' in opts?opts.permission:true)},globalState:{get:(k,d)=>state.get(k)??d,update:(k,x)=>{state.set(k,x)}},subscriptions:[],globalStorageUri:{fsPath:'unused'}};
  const investigate=createInvestigator(v,ctx,get,async()=>{events.push('SAVE');return '/file'});
  installMonitor(v,ctx,get,investigate);
  t.after(()=>ctx.subscriptions.at(-1).dispose());
  const tick=ms=>[...timers].find(([,delay])=>delay===ms)?.[0]();
  return {bar,commands,events,lines,timers,tick,cfg,disconnect:()=>{live=null},add:()=>{available=true}};
}
test('manual start, empty ticks do a single SELECT each with zero AI or mail',async t=>{
 const r=rig(t,{empty:true});a.equal(r.events.length,0);
 await r.commands.startMonitor();await r.commands.startMonitor();
 a.deepEqual([...r.timers.values()],[60000]);r.tick(60000);await flush();
 a.deepEqual(r.events,['SQL','SQL']);a.match(r.bar.text,/Running/);
 r.commands.stopMonitor();a.equal(r.timers.size,0);a.match(r.bar.text,/Stopped/);
});
test('new queue record triggers one investigation, no repeats and no email when opted out',async t=>{
 const r=rig(t,{empty:true});await r.commands.startMonitor();r.add();r.tick(60000);await flush();r.tick(60000);await flush();
 a.deepEqual(r.events.filter(x=>x!=='SQL'),['CLAIM','AI','RENEW','SAVE','DONE']);
 a.ok(!r.lines.join('').includes('not-public'));
});
test('explicit mail only after save and done',async t=>{
 const r=rig(t,{answer:'Start with email'});await r.commands.startMonitor();
 a.deepEqual(r.events.slice(-3),['SAVE','DONE','MAIL']);
});
test('lost claim never sends evidence to model',async t=>{
 const r=rig(t,{fail:'CLAIM'});await r.commands.startMonitor();
 a.ok(!r.events.includes('AI'));a.equal(r.timers.size,0);a.match(r.bar.text,/Error/);
});
test('wrong connection or no permission blocks startup',async t=>{
 const r=rig(t,{cfg:{allowedCallPrograms:[]}});await r.commands.startMonitor();
 a.deepEqual(r.events,[]);a.match(r.bar.text,/Error/);
});
test('disconnect stops polling',async t=>{
 const r=rig(t,{empty:true});await r.commands.startMonitor();r.disconnect();r.tick(60000);await flush();
 a.equal(r.timers.size,0);a.deepEqual(r.events,['SQL']);
});
test('overlap skipped, renew and cancel during analysis',async t=>{
 let finish;
 const r=rig(t,{wait:new Promise(resolve=>{finish=resolve})});const job=r.commands.startMonitor();await flush();
 r.tick(60000);r.tick(90000);await flush();r.commands.stopMonitor();finish();await job;
 a.deepEqual(r.events.filter(x=>x!=='SQL'),['CLAIM','AI','RENEW']);
 a.equal(r.timers.size,0);
});
test('bad model citation never reaches save, DONE or SMTP',async t=>{
 const r=rig(t,{brief:brief.replace('L5','L8')});await r.commands.startMonitor();
 a.equal(r.events.at(-1),'AI');a.match(r.bar.text,/Backoff/);
});
test('Copilot failure defers without DONE and keeps timer',async t=>{
 const r=rig(t,{fail:'AI'});await r.commands.startMonitor();a.equal(r.events.at(-1),'AI');a.ok([...r.timers.values()].includes(60000));a.match(r.bar.text,/Backoff/);
});
test('configuration drift stops the next scheduled run',async t=>{
 const r=rig(t,{empty:true});await r.commands.startMonitor();r.cfg.incidentEmailTo='other@example.org';r.tick(60000);await flush();
 a.equal(r.timers.size,0);a.deepEqual(r.events,['SQL']);
});
test('timezone with DST, boundaries and overnight windows',()=>{
 const inToronto=(s,e,d)=>inWindow('America/Toronto',s,e,new Date(d));
 a.ok(inToronto('00:00','09:00','2026-12-19T05:00Z'));
 a.ok(!inToronto('00:00','09:00','2026-06-19T13:00Z'));
 a.ok(inToronto('23:00','03:00','2026-06-19T06:00Z'));
 a.ok(inToronto('00:00','00:00','2026-06-19T16:00Z'));
 a.throws(()=>inToronto('24:01','00:00','2026-06-19T16:00Z'));
});
test('one bilingual model request yields two submissions after DONE',async t=>{
 const th=brief.replace('Job stopped','งานหยุดทำงาน');
 const r=rig(t,{cfg:{incidentEmailRecipients:{en:['a@example.org','A@example.org'],th:['b@example.org']}},
  answer:'Start with email',brief:brief+'\n---TH---\n'+th});
 await r.commands.startMonitor();
 a.equal(r.events.filter(x=>x==='AI').length,1);
 a.deepEqual(r.events.slice(-3),['DONE','MAIL','MAIL']);
});
test('Thai missing evidence stops before DONE',async t=>{
 const r=rig(t,{cfg:{incidentEmailRecipients:{th:['a@example.org']}},answer:'Start with email',
  brief:brief+'\n---TH---\n'+brief.replace('Job stopped','งานหยุด').replace('L5','L99')});
 await r.commands.startMonitor();a.equal(r.events.at(-1),'AI');
});

test('100 pending jobs in one tick call model once, save each and mail once',async t=>{
 const r=rig(t,{burst:true,answer:'Start with email'});
 await r.commands.startMonitor();
 for(const [key,count] of [['AI',1],['CLAIM',100],['SAVE',100],['DONE',100],['MAIL',1]])
  a.equal(r.events.filter(x=>x===key).length,count,key);
});
test('probe before first claim only for unknown access',async t=>{
 const r=rig(t,{permission:undefined});await r.commands.startMonitor();
 a.equal(r.events[0],'AI');a.equal(r.events.filter(x=>x==='AI').length,2);
});
test('denied model never reads the queue',async t=>{
 const r=rig(t,{permission:false});await r.commands.startMonitor();
 a.deepEqual(r.events,[]);a.match(r.bar.text,/Error/);
});
test('approved address change applies on next idle tick',async t=>{
 const r=rig(t,{empty:true,answer:'Start with email',apply:'Apply and continue'});
 await r.commands.startMonitor();r.cfg.incidentEmailTo='new@example.org';r.add();r.tick(60000);await flush();
 a.ok(r.events.includes('MAIL'));a.match(r.lines.join(' '),/Settings applied/);
});
test('out of window remains Scheduled after finally',async t=>{
 const now=new Date();
 const start=new Date(+now+3600000).toISOString().slice(11,16);
 const end=new Date(+now+7200000).toISOString().slice(11,16);
 const r=rig(t,{cfg:{monitorTimeZone:'UTC',monitorStartTime:start,monitorEndTime:end}});
 await r.commands.startMonitor();a.match(r.bar.text,/Scheduled/);a.match(r.lines.join(),/next local start/);a.deepEqual(r.events,[]);
 r.cfg.monitorStartTime=end;r.tick(60000);await flush();a.match(r.bar.text,/Running/);
});
test('auto-start remembers approved choice across reload and manual stop disarms it',async t=>{
 const state=new Map(),opts={state,cfg:{monitorAutoStart:true},empty:true};
 const first=rig(t,opts);await first.commands.startMonitor();
 a.ok(state.get('aimon.approval.v35'));
 const second=rig(t,opts);await flush();a.ok(second.events.includes('SQL'));
 second.commands.stopMonitor();a.equal(state.get('aimon.approval.v35'),undefined);
});
test('AI deadline releases heartbeat and preserves polling',async t=>{
 let trigger;
 const real=setTimeout;
 t.mock.method(global,'setTimeout',(fn,ms,...args)=>{if(ms===210000){trigger=fn;return;}return real(fn,ms,...args)});
 const r=rig(t,{wait:new Promise(()=>{})});
 const start=r.commands.startMonitor();await flush();trigger();await start;
 a.match(r.bar.text,/Backoff/);a.deepEqual([...r.timers.values()],[60000]);
 a.ok(!r.events.includes('DONE')&&!r.events.includes('MAIL'));
});
