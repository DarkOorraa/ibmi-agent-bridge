const {routes,manual}=require('../routes');
const {makeMail}=require('../mail');
const {test}=require('node:test'),a=require('node:assert/strict');
const cfg=o=>({get:(k,d)=>o[k]??d});
const list={en:['ops@example.org','OPS@example.org'],th:['other@example.org']};
test('redirect both languages to test only, disable manual legacy mail',()=>{
 const c=cfg({incidentEmailTestMode:true,incidentEmailTestTo:'test@example.org',incidentEmailRecipients:list,incidentEmailTo:'old@example.org'});
 a.deepEqual(routes(c).map(x=>[x.lang,x.to]),[['en','test@example.org'],['th','test@example.org']]);a.equal(manual(c),'');
});
test('disabled or invalid settings never fan out',()=>{
 a.deepEqual(routes(cfg({incidentEmailEnabled:false,incidentEmailRecipients:list})),[]);
 for(const o of [{incidentEmailTestMode:true},{incidentEmailRecipients:{en:["x')"]}},{incidentEmailSubjectPrefix:"bad')"}])
  a.throws(()=>routes(cfg(o)));
});
test('Thai entity encoded with bounded HTML and ASCII subject',()=>{
 const r=routes(cfg({incidentEmailRecipients:list}))[1];
 const cl=makeMail(r.to,'J000000001','Summary: '+'ทดสอบ'.repeat(190)+'\nRecovery: ตรวจสอบ','html','Initial',r);
 a.ok(/^[\x20-\x7e]+$/.test(cl));a.match(cl,/&#3607;/);a.match(cl,/CONTENT\(\*HTML\)/);a.ok(cl.length<5300);
});
