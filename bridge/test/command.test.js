const {test}=require('node:test'),a=require('node:assert/strict'),{run,build}=require('../command');
const settings={get:k=>({allowedWriteLibraries:['DEVLIB'],allowedWriteConnection:'DEV',allowedCallPrograms:['DEVLIB/TEST']})[k]};
const v={workspace:{isTrusted:true,getConfiguration:()=>settings}},c={getConfig:()=>({name:'DEV'})};
const call={action:'CALL',library:'DEVLIB',program:'TEST'};
const exec=x=>run(v,()=>c,x,{});
test('compile targets and default replacement',()=>{
for(const action of ['CRTBNDRPG','CRTBNDCL','CRTSQLRPGI']){
const q=build({...call,action,sourceLibrary:'DEVLIB',sourceFile:'SRC',member:'M'},settings);
a.ok(q.includes('DEVLIB/TEST) SRCFILE(DEVLIB/SRC) SRCMBR(M)'));a.ok(q.endsWith('REPLACE(*NO)'));}});
test('reject unapproved programs, commands and unsafe inputs',()=>{
for(const args of [{library:'PROD'},{program:'OTHER'},{parameters:["X')"]},{action:'DLTPGM'},{command:'x'}])a.throws(()=>build({...call,...args},settings));});
test('ILE parameters and nonzero result',async()=>{c.runCommand=async o=>{a.equal(o.environment,'ile');a.equal(o.command,"QSYS/CALL PGM(DEVLIB/TEST) PARM('001' 2)");return {code:1,stderr:'CPF'}};
const r=await exec({...call,parameters:['001',2]});a.equal(r.success,false);a.equal(r.stderr,'CPF')});
test('no retry on lost connection',async()=>{let n=0;c.runCommand=async()=>{n++;throw Error('lost')};a.equal((await exec(call)).status,'outcome-unknown');a.equal(n,1)});
