const {test}=require('node:test'),a=require('node:assert/strict');
const r=require('../report'),m=require('../mail');
const meta=r.identity([{kind:'job',jobInfo:'READY 123456/JOBUSER/DEMO EC=20',lines:[[1,'Job 123456/JOBUSER/DEMO submitted by job 987654/SCHED/JOBS.']]}]);
const brief='Summary: Missing target\nJob number: 111111\nFailed program: MISSING\nError ID: CPD0170\nSeverity: 40\nCategory: CALL target not found\nRoot cause: Target not found\nEvidence: J000000001 L2 target missing. Repeat Evidence: J000000001 L2; L3; L4, in time order. Log tail incomplete.\nRecovery: Verify Repeat Call: DEMO | MISSING | 800 | L2';
const book={job:'DEMO',status:'NOT_FOUND',severity:'UNKNOWN'};
const mail=(lang='en',b=book,body=brief)=>m.makeMail('ops@example.org','J000000001',body,'html','Initial',{prefix:'[AIMON]',test:true,lang},b,meta);
test('qualified job metadata wins and submitter stays separate',()=>{
 a.equal(meta.user,'JOBUSER');a.equal(meta.submitter,'987654/SCHED/JOBS');
 const result=mail();a.match(result,/Job number.*123456.*Job User.*JOBUSER.*Submitted by.*SCHED/);
 a.doesNotMatch(result,/111111|1 jobs|Repeat |OFFICIAL RECOVERY/);
 a.match(result,/\[TEST\].*DEMO.*CPD0170/);a.match(result,/Incident severity.*UNKNOWN.*Message severity.*40/);
 a.match(result,/Failed CALL target.*Program calls.*<td>MISSING/);a.match(result,/Log tail incomplete/);
});
test('no job means no inferred user from transfer',()=>{
 a.equal(r.identity([{kind:'transfer',jobInfo:'READY 123456/USER/JOB'}]).user,'Unknown');
});
test('marker with 15 digits fits 50 and decodes delays',()=>{
 const jobInfo='READY 123456/ABCDEFGHIJ/ABCDEFGHIJ 210000000065090';
 a.equal(jobInfo.length,50);
 const info=r.identity([{kind:'job',jobInfo}]);
 a.equal(info.scan-info.end,65000);a.equal(info.copy-info.end,90000);
 a.match(r.timeline(info,info.end+180000),/180s.*within/);
 a.match(r.timeline(info,info.end+360000),/over/);
});
test('Thai template keeps verified identity and original recovery',()=>{
 const result=mail('th',{...book,status:'COMPLETE',severity:'3.1',recovery:['Check & verify']},brief+'\nImpact: งานหยุด');
 a.match(result,/3.1 URGENT.*Job User.*JOBUSER.*OFFICIAL RECOVERY.*Check &#38; verify/);
 a.ok(/^[\x20-\x7e]+$/.test(result));
});
test('long official recovery omitted whole, no markup injection',()=>{
 const result=mail('en',{...book,status:'PARTIAL',recovery:['<img>'.repeat(2000)]});
 a.match(result,/See saved local report/);a.doesNotMatch(result,/<img>/);a.ok(result.length<5300);
});
test('timed marker resolves job and preserves recovery with old labels',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path');
 const dir=await fs.mkdtemp(path.join(require('os').tmpdir(),'aimon-test-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 await fs.writeFile(path.join(dir,'DEMO.htm'),'<table><tr><td>Name</td><td>DEMO</td></tr></table>');
 for(const suffix of ['EC=20','210000000065090']){
  const info=await require('../runbook').lookup(dir,'READY 123456/USER/DEMO '+suffix);
  a.equal(info.status,'PARTIAL');a.equal(info.job,'DEMO');
 }
});
test('limits email size while preserving job number and user',()=>{
 const result=mail('th',book,'Summary: '+'ท'.repeat(1400));
 a.match(result,/123456.*JOBUSER.*saved local report/);a.ok(result.length<5300);
});
