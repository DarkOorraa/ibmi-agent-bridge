'use strict';
const {createHash,randomBytes}=require('node:crypto');
const mail=require('./mail');
const command=require('./command');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,32);
const min=60000;
function config(s){
 const options={};
 for(const [k,d,max] of [['GroupingWindowMinutes',30,1440],['UpdateEmailMinutes',5,1440],
  ['MaxQueueBatch',100,100],['MaxSampleJobs',3,10],['AutoCloseMinutes',30,1440],['EmailMaxPerHour',20,500]]){
  const n=s.get('incident'+k,d);
  if(!Number.isInteger(n)||n<1||n>max)throw Error('Bad limit '+k);
  options[k]=n;
 }
 options.enabled=s.get('incidentGroupingEnabled',true);
 options.mirror=s.get('incidentGroupMirror',false);
 return options;
}
// Match explicit signatures only. Ambiguous or incomplete evidence stays separate.
function fingerprint(item){
 const keys=new Set();
 if(item.additionalPending)return null;
 for(const log of item.logs){
  let found=false;
  for(const [n,line] of log.lines){
   const x=line.trim().toUpperCase();
   let key;
   const ssh=/\b(?:SSH:\s*|SFTP:?\s+)?CONNECT(?:ION)? TO (?:HOST )?([A-Z0-9][A-Z0-9.-]*) PORT (\d{1,5}):?\s+(CONNECTION TIMED OUT|CONNECTION REFUSED|NO ROUTE TO HOST|NETWORK IS UNREACHABLE)\b/.exec(x);
   const lock=/\b(CPF5027|RNX1218)\b.*?\b([A-Z][A-Z0-9_]{0,9}\/[A-Z][A-Z0-9_]{0,9})\b.*?\b(?:RRN|RECORD NUMBER)\s*[=:]?\s*(\d+)\b/.exec(x);
   const auth=/\b(?:SSH|SFTP):?\s+([A-Z0-9._-]+@[A-Z0-9.-]+):(\d+)\s+(AUTHENTICATION FAILED|PERMISSION DENIED)/.exec(x);
   const app=/\b((?:RNX|MCH)\d{4})\b.*?\bPROGRAM\s+([A-Z0-9_]+\/[A-Z0-9_]+)\s+(?:AT )?STATEMENT\s+(\d+)\b/.exec(x);
   const match=ssh||lock||auth||app;
   if(match)key=match.slice(1);
   if(key){found=true;keys.add(hash(key));}
   else if(/\b(?:ESCAPE|DIAGNOSTIC|RNX\d{4}|MCH\d{4}|SQL\d{4}|AUTHENTICATION FAILED|PERMISSION DENIED|CONNECTION REFUSED|CONNECTION TIMED OUT)\b/.test(x))return null;
  }
  if(!found&&log.kind==='transfer')return null;
 }
 return keys.size===1?[...keys][0]:null;
}
const {routes}=require('./routes');
function plan(run,item,db,now=Date.now()){
 const opt=run.options;
 const fp=opt.enabled?fingerprint(item):null;
 const scope=hash([run.email,run.routes,run.style,run.model.id,...(run.dir?[run.dir]:[])]);
 let g=fp&&db.groups.find(g=>g.fp===fp&&!!g.meta===!!item.meta&&hash(g.runbook||null)===hash(item.runbook||null)&&g.scope===scope&&g.status==='OPEN'&&
  now-g.last<min*Math.min(opt.GroupingWindowMinutes,opt.AutoCloseMinutes));
 if(!g){
  g={meta:item.meta,runbook:item.runbook,id:randomBytes(8).toString('hex').toUpperCase(),fp:fp||hash([item.incident,now]),scope,
    first:now,last:now,status:'OPEN',jobs:[],sent:{},reports:{},sample:item.incident,dirty:true};
 }
 return g;
}
function record(db,g,item,reports,now=Date.now()){
 if(!db.groups.includes(g))db.groups.push(g);
 g.reports=reports;g.last=now;g.dirty=true;
 if(!g.jobs.includes(item.incident))g.jobs.push(item.incident);
}
function snapshot(context,run){
 const key='aimon.groups.v1.'+hash([run.name,run.lib]);
 const store=context.globalState;
 const db=JSON.parse(JSON.stringify(store.get(key,{groups:[],times:[]})));
 return {db,save:()=>store.update(key,JSON.parse(JSON.stringify(db)))};
}
async function mirror(v,run,g,token,check){
 if(!run.options.mirror||!g.dirty)return;
 check();
 const args=[g.id,g.fp,String(g.jobs.length),g.status,g.sample,String(g.lastMail||0),String(g.first),String(g.last)];
 const r=await command.run(v,()=>run.c,{action:'CALL',library:run.lib,program:'AIMON06',parameters:args},token);
 if(!r.success)throw Error('Check AIMON06');
 g.dirty=false;
}
function content(g,lang,limit,update){
 const list=g.jobs.slice(0,limit).join(', ')+(g.jobs.length>limit?' ...':'');
 const title=(update?'Update':'Initial')+' | '+g.jobs.length+' jobs';
 const prefix=lang==='th'?'Summary: '+(update?'อัปเดต':'แจ้งครั้งแรก')+' '+g.jobs.length+' งาน | '+g.id+' | '+list+' | ตัวอย่าง '+g.sample+'\n':'Summary: '+title+' | '+g.id+' | '+list+' | Sample '+g.sample+'\n';
 return {title,brief:g.meta?g.reports[lang]:prefix+g.reports[lang]};
}
async function flush(env){
 const {run,db,save,check,log,v,token}=env;
 if(!db.groups.length)return;
 const now=Date.now(),opt=run.options;
 const scope=hash([run.email,run.routes,run.style,run.model.id,...(run.dir?[run.dir]:[])]);
 db.times=db.times.filter(t=>now-t<60*min);
 let capped=false;
 for(const g of db.groups){
  if(g.status==='OPEN'&&now-g.last>=opt.AutoCloseMinutes*min){g.status='QUIET';g.dirty=true;}
  if(run.email&&scope===g.scope){
   for(const route of run.routes){
    const key=hash(route),prev=g.sent[key];
    if(prev&&(prev.count>=g.jobs.length||prev.state!=='submitted'||now-prev.at<opt.UpdateEmailMinutes*min))continue;
    if(db.times.length>=opt.EmailMaxPerHour){capped=true;break;}
    const {title,brief}=content(g,route.lang,opt.MaxSampleJobs,!!prev);
    const note=route.include===false?brief.split(/\r?\n/).filter(l=>!/^Evidence:/i.test(l)).join('\n'):brief;
    let cl;
    try{cl=mail.makeMail(route.to,g.sample,note,run.style,title,route,g.runbook,g.meta&&{
      ...g.meta,count:g.jobs.length,group:g.id,list:g.jobs.slice(0,opt.MaxSampleJobs).join(', ')
    });
    }catch{
     g.sent[key]={count:g.jobs.length,at:Date.now(),state:'format-failed'};
     await save();
     log(g.id+' oversized or invalid mail. Review saved report.');
     v.window.showWarningMessage('AIMON '+g.id+' could not format email. Review saved report.');
     continue;
    }
    check();
    // Reserve before I/O. Never replay an uncertain send after a crash.
    const send=g.sent[key]={count:g.jobs.length,at:Date.now(),state:'reserved'};
    db.times.push(send.at);
    await save();check();
    send.state=await mail.submit(run.c,cl);
    if(send.state==='submitted'){send.acceptedAt=Date.now();g.lastMail=send.acceptedAt;g.dirty=true;}
    const elapsed=Math.floor((send.acceptedAt-g.meta?.end)/1000);
    log(g.id+' '+route.lang+' '+send.state+' • '+send.count+(send.count===1?' job':' jobs')+
      (elapsed>=0&&elapsed<86400?' | sample end to SMTP submission '+elapsed+'s'+(elapsed>300?' over 5 min':' within 5 min'):''));
    await save();
    if(send.state!=='submitted')v.window.showWarningMessage('AIMON '+g.id+' mail '+send.state+'. Check SMTP. Automatic resend blocked.');
   }
  }
  await mirror(v,run,g,token,check);
 }
 if(capped)log('Hourly mail cap reached. Pending notifications deferred.');
 db.groups=db.groups.filter(g=>now-g.last<7*24*60*min);
 await save();
}
module.exports={config,routes,plan,record,snapshot,flush,fingerprint,content};
