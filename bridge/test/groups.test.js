'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),g=require('../groups');
const line='ssh: connect to host server-a port 22: Connection timed out';
const item=(n=1,x=line)=>({incident:'J'+String(n).padStart(9,'0'),logs:[{kind:'job',lines:[[1,x]]}]});
function setup(){
 const run={options:g.config({get:(k,d)=>d}),model:{id:'test'},routes:[{lang:'en',to:'ops@example.org'}],email:true,style:'html'};
 const db={groups:[],times:[]},mail=[];
 run.c={runCommand:async({command})=>{mail.push(command);return {code:0}}};
 return {run,db,mail,check(){},log(){},save:async()=>{},v:{window:{showWarningMessage(){}}}};
}
function add(e,i){
 const b=g.plan(e.run,i,e.db);
 g.record(e.db,b,i,{en:'Summary: Timeout'});
 return b;
}
test('100 simultaneous jobs yield one initial and one deferred update',async()=>{
 const e=setup();
 for(let n=1;n<=100;n++){add(e,item(n));await g.flush(e);}
 a.equal(e.db.groups.length,1);a.equal(e.mail.length,1);
 const b=e.db.groups[0];a.equal(b.jobs.length,100);
 Object.values(b.sent)[0].at-=301000;
 await g.flush(e);await g.flush(e);
 a.equal(e.mail.length,2);a.match(e.mail[1],/100 jobs/);
});
test('generic ends, ambiguous messages and separate targets stay independent',()=>{
 const e=setup();
 for(const x of [line,line.replace('server-a','server-b'),line.replace('22','23'),'CPF1164 end code 20','CPF1164 end code 20'])add(e,item(e.db.groups.length+1,x));
 a.equal(e.db.groups.length,5);
 const mixed=item();mixed.logs.push(item(2,line.replace('22','23')).logs[0]);
 a.equal(g.fingerprint(mixed),null);
});
test('window expiry, repeated job and disabled grouping',()=>{
 const e=setup(),b=add(e,item());add(e,item());a.equal(b.jobs.length,1);
 b.last-=1800001;add(e,item(2));e.run.options.enabled=false;add(e,item(3));a.equal(e.db.groups.length,3);
});
test('hourly cap defers, uncertain SMTP is never repeated',async()=>{
 const e=setup();e.run.options.EmailMaxPerHour=1;
 add(e,item());add(e,item(2,'unknown'));await g.flush(e);a.equal(e.mail.length,1);
 e.db.times=[];e.run.c.runCommand=async()=>{e.mail.push('unknown');throw Error()};
 await g.flush(e);e.db.times=[];await g.flush(e);a.equal(e.mail.length,2);
});
