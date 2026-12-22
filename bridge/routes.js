'use strict';
const mail=require('./mail');
function routes(s){
 if(!s.get('incidentEmailEnabled',true))return [];
 const list=s.get('incidentEmailRecipients',{en:[],th:[]});
 if(!list||typeof list!=='object'||Array.isArray(list)||Object.keys(list).some(k=>!['en','th'].includes(k)))throw Error('Invalid recipient groups');
 const result=[];
 const lang=s.get('incidentEmailDefaultLanguage','en');
 if(!['en','th'].includes(lang))throw Error('Invalid language');
 const test=s.get('incidentEmailTestMode',false);
 const testTo=s.get('incidentEmailTestTo','');
 if(test&&!testTo)throw Error('Set a test address');
 for(const code of ['en','th']){
  const addresses=list[code]??[];
  if(!Array.isArray(addresses)||addresses.length>50)throw Error('Invalid list');
  const seen=new Set();
  for(const addr of addresses){
   const to=mail.recipient({get:()=>test?testTo:addr});
   if(!to)throw Error('Empty address');
   if(!seen.has(to.toLowerCase()))result.push({to,lang:code});
   seen.add(to.toLowerCase());
  }
 }
 if(!result.length){
  const to=test?mail.recipient({get:()=>testTo}):mail.recipient(s);
  if(to)result.push({to,lang});
 }
 const prefix=s.get('incidentEmailSubjectPrefix','[AIMON]');
 if(typeof prefix!=='string'||!/^[A-Za-z0-9 ._\[\]-]{1,32}$/.test(prefix))throw Error('Invalid subject prefix');
 return result.map(r=>({...r,prefix,include:s.get('incidentEmailIncludeEvidence',true),test}));
}
function manual(s){
 const r=routes(s);
 return r.length===1&&r[0].lang==='en'&&r[0].include&&!r[0].test&&!Object.values(s.get('incidentEmailRecipients',{})).some(x=>x.length)?r[0].to:'';
}
const names={'Summary':'สรุป','Job':'งาน','Job number':'เลขงาน','Subsystem':'ระบบย่อย','Start':'เริ่ม','End':'สิ้นสุด','Duration':'ระยะเวลา','End code':'รหัสจบ','Error ID':'รหัสผิดพลาด','Severity':'ความรุนแรง','Root program':'โปรแกรมเริ่มต้น','Failed program':'โปรแกรมที่พบปัญหา','Statement':'บรรทัด','Impact':'ผลกระทบ','Category':'ประเภท','Contributing factor':'ปัจจัยร่วม','Confidence':'ความมั่นใจ','Root cause':'สาเหตุ','Call':'ลำดับการเรียก','Evidence':'หลักฐาน','SFTP':'SFTP','DEV source':'โค้ด DEV','DEV data':'ข้อมูล DEV','Verify on PROD':'ตรวจบน PROD','Recovery':'แนวทางแก้ไข'};
function thai(id,brief){
 const encode=s=>Array.from(s,c=>/[\x20-\x7e]/.test(c)&&!/[&<>$;\\`"']/.test(c)?c:'&#'+c.codePointAt(0)+';').join('');
 const fields=mail.parseBrief(brief);
 const head="<html><body><b>AIMON | "+id+"</b><table border='1' cellpadding='6'>";
 const foot='</table><p>'+encode('ข้อมูล DEV ยืนยันผลบน PROD ไม่ได้')+'</p></body></html>';
 const rows=[];
 for(const k of new Set(['Summary','Root cause','Recovery','Evidence',...fields.keys()])){
  if(!fields.has(k))continue;
  const value=fields.get(k).join(' / ');
  rows.push([encode(names[k]||k),Array.from(value,encode)]);
 }
 function render(limit){
  return head+rows.slice(0,limit).map(([label,text])=>'<tr><th>'+label+'</th><td>'+text.join('')+'</td></tr>').join('')+
   (limit<rows.length?'<tr><td colspan="2">...</td></tr>':'')+foot;
 }
 let count=rows.length;
 while(count>4&&render(count).length>5000)count--;
 while(render(count).length>5000){
  const longest=rows.slice(0,count).sort((a,b)=>b[1].join('').length-a[1].join('').length)[0][1];
  if(longest.length<12)throw Error('Cannot fit report');
  longest.splice(-10,10,'...');
 }
 return render(count);
}
module.exports={routes,manual,thai};
