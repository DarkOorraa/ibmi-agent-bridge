'use strict';

// Never accept a recipient, raw CL, or attachments from the model or job log.
function recipient(settings) {
  const value=settings.get('incidentEmailTo','') ?? '';
  if(value==='')return '';
  if(typeof value!=='string'||value.length>128||
     !/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)||
     /\s|\.\./.test(value))throw Error('Set one plain incidentEmailTo address in User Settings or clear it.');
  return value;
}
// Body text is data. Only the fixed template can contribute HTML.
function escapeText(text) {
  return text.replace(/[&<>$`\\;"]/g,c=>'&#'+c.charCodeAt(0)+';');
}
const labels=['Limit','Summary','Job','Job number','Subsystem','Start','End','Duration','End code','Error ID',
  'Severity','Root program','Failed program','Statement','Impact','Category','Contributing factor',
  'Confidence','Root cause','Call','Evidence','SFTP','DEV source','DEV data','Verify on PROD','Recovery'];
function parseBrief(brief){
  const names=new Map(labels.map(k=>[k.toLowerCase(),k]));
  for(const [k,v] of Object.entries({'สรุป':'Summary','ผลกระทบ':'Impact','สาเหตุ':'Root cause','หลักฐาน':'Evidence',
    'แนวทางแก้ไข':'Recovery','next steps':'Recovery','recommendation':'Recovery','error':'Error ID'}))names.set(k,v);
  const sections=new Map();
  let lines;
  for(const raw of brief.split(/\r\n?|\n/)){
    let text=raw.trim().replace(/^#{1,5}\s+/,'').replace(/\*\*/g,'');
    if(!text)continue;
    const match=/^([^:：]{1,25})[:：](.*)$/.exec(text);
    const name=names.get((match?match[1]:text).trim().toLowerCase());
    if(name||!lines){
      const key=name||'Summary';
      if(!sections.has(key))sections.set(key,[]);
      lines=sections.get(key);
      if(name)text=match?match[2].trim():'';
    }
    if(text)lines.push(text);
  }
  return sections;
}
function formatHtml(id,brief,compact=false){
  if(!/^J[0-9]{9}$/.test(id))throw Error('Bad incident ID.');
  const fields=parseBrief(brief);
  const caution='DEV findings cannot confirm production data.';
  if(compact==='text')return '<html><body><b>AIMON | '+id+'</b><p>'+caution+'</p>'+
    [...fields].map(([k,v])=>'<p><b>'+k.toUpperCase()+'</b><br>'+v.map(escapeText).join('<br>')+'</p>').join('')+'</body></html>';
  const val=k=>(fields.get(k)||[]).map(escapeText).join('<br>');
  const table=compact?"<table width='100%' cellpadding='5'>":"<table width='100%' cellspacing='0' cellpadding='8' style='border-collapse:collapse;font:14px/20px Arial,sans-serif;color:#18344a'>";
  const block=(title,body,tone='#224664')=>body?compact?"<tr><td><b>"+title+"</b>"+body+"</td></tr>":
    "<tr><td bgcolor='"+tone+"' style='color:white;font:bold 13px Arial;padding:9px 12px'>"+title+"</td></tr><tr><td>"+body+"</td></tr>":'';
  function details(keys){
    const rows=keys.filter(k=>val(k)).map((k,i)=>
      (i%2?"<tr bgcolor='#f0f5f8'>":"<tr>")+
      (i?"<td>":"<td width='32%'>")+'<b>'+k+"</b></td><td>"+val(k)+'</td></tr>').join('');
    return rows?table+rows+'</table>':'';
  }
  function grid(key,headers){
    const rows=fields.get(key)||[];
    if(!rows.length)return '';
    const header="<tr bgcolor='#e6eef4'>"+headers.map(h=>"<th align='left'>"+h+'</th>').join('')+'</tr>';
    return table+header+rows.map((row,i)=>{
      const cells=row.split('|').map(s=>s.trim());
      const content=cells.length===headers.length?cells.map(c=>'<td>'+escapeText(c||'Unknown')+'</td>').join(''):
        "<td colspan='"+headers.length+"'>"+escapeText(row)+'</td>';
      return "<tr bgcolor='"+(i%2?'#f0f5f8':'#ffffff')+"'>"+content+'</tr>';
    }).join('')+'</table>';
  }
  const calls=grid('Call',['Caller','Called','Stmt','Basis']);
  const transfers=grid('SFTP',['Transfer','Result','Evidence']);
  const finding=details(['Category','Confidence','Root cause','Contributing factor']);
  const dev=details(['DEV source','DEV data']);
  const run=details(['Job','Job number','Subsystem','Start','End','Duration','End code','Error ID','Severity','Root program','Failed program','Statement']);
  if(fields.size===1 && fields.has('Summary') && Buffer.byteLength(brief)>4000)
    return formatHtml(id,brief,'text');
  return "<html><body style='margin:0;padding:12px;background:#eff4f8'>"+
    "<table align='center' width='100%' cellpadding='0' cellspacing='0' bgcolor='white' style='max-width:640px;overflow-wrap:anywhere;font:15px/22px Arial,sans-serif;color:#18344a'>"+
    "<tr><td bgcolor='#102e46' style='border-top:4px solid #14b8a6;padding:18px;color:white'>"+
    "<b style='font-size:12px;color:#94ebdc;letter-spacing:2px'>AIMON / "+id+"</b><br><b style='font-size:20px'>Incident investigation</b></td></tr>"+
    (val('Summary')?"<tr><td style='padding:14px'><b>"+val('Summary')+'</b></td></tr>':'')+
    block('Incident details',run)+block('Assessment',finding,'#913c1e')+
    block('Program calls',calls)+block('Log evidence',details(['Evidence']))+
    block('SFTP',transfers)+block('DEV observations',dev)+
    "<tr><td bgcolor='#fff3d7' style='padding:10px;color:#754411'>"+caution+'</td></tr>'+
    block('RECOVERY',details(['Impact','Verify on PROD','Recovery']),'#006653')+
    '</table></body></html>';
}
function makeMail(to,id,brief,format='html',title='Incident investigation',route=null,runbook,meta) {
  if(!/^J[0-9]{9}$/.test(id))throw Error('Bad incident ID.');
  recipient({get:()=>to});
  if(!to)throw Error('Missing recipient.');
  const text=brief.normalize('NFC').replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029]/g,' ').trim();
  if(!text||Buffer.byteLength(text)>5000)throw Error('Shorten the brief before completing.');
  let body,option='';
  if(meta){
    const report=require('./report');
    const th=route?.lang==='th';
    if(format!=='plain'||th)option=' CONTENT(*HTML)';
    title=report.subject(parseBrief(report.normalize(text)),meta,runbook,title);
    body=report.render(id,text,meta,runbook,!!option,th,parseBrief);
  }else if(route?.lang==='th'){body=require('./routes').thai(id,text);option=' CONTENT(*HTML)';}
  else if(format==='html'){
    body=formatHtml(id,text);
    if(Buffer.byteLength(body)>5000)body=formatHtml(id,text,true);
    if(Buffer.byteLength(body)>5000)body=formatHtml(id,text,'text');
    option=' CONTENT(*HTML)';
  }else if(format==='plain'){
    body=text.replace(/[\r\n]+/g,' | ').replace(/[&$`\\;<>]/g,' ').replace(/ +/g,' ').trim();
  }else throw Error('Choose html or plain for incidentEmailFormat.');
  if(runbook&&!meta){
    const section=require('./runbook').section;
    title='['+runbook.severity+' '+runbook.status+'] '+title;
    const encode=s=>Array.from(s,c=>c==='\n'?'<br>':/^[a-zA-Z0-9 .,\/:_@()-]$/.test(c)?c:'&#'+c.codePointAt(0)+';').join('');
    const original=body;
    const candidates=option?[original,...(route?.lang==='th'?[]:[formatHtml(id,text,true),formatHtml(id,text,'text')])]:[original];
    body='';
    for(const full of [true,false]){
      const official=section(runbook,full).replace(/[–—]/g,'-');
      for(const base of candidates){
        const combined=option?base.replace(/<body[^>]*>/i,tag=>tag+
          "<p style='color:#006653'><b>OFFICIAL RECOVERY PROCEDURE</b><br>"+encode(official)+
          "</p><b style='color:#34468a'>AI ANALYSIS AND RECOMMENDATIONS</b><br>"):
          'OFFICIAL RECOVERY PROCEDURE | '+official.replace(/\n/g,' | ')+' | AI ANALYSIS AND RECOMMENDATIONS | '+base;
        if(!option&&/[^\x20-\x7e]|[&$<>\x60\\;]/.test(combined))continue;
        if(Buffer.byteLength(combined)<=5000){body=combined;break;}
      }
      if(body)break;
    }
    if(!body){
      const note=section(runbook,false)+' | AI analysis in saved local brief.';
      body=option?'<html><body>'+encode(note)+'</body></html>':note;
    }
  }
  if(!body||Buffer.byteLength(body)>5000)throw Error('Shorten the formatted brief and use the same session.');
  const quote=s=>"'"+s.replaceAll("'","''")+"'";
  return 'QSYS/SNDSMTPEMM RCP(('+quote(to)+' *PRI)) SUBJECT('+
    quote((route?(route.test?'[TEST] ':'')+route.prefix+' '+route.lang.toUpperCase():'AIMON')+' | '+(meta?title:id+' | '+title))+') NOTE('+quote(body)+')'+option;
}
async function submit(c,cl) {
  try {
    const result=await c.runCommand({environment:'ile',command:cl});
    return result?.code===0?'submitted':Number.isInteger(result?.code)?'failed':'unknown';
  }catch { return 'unknown'; }
}
module.exports={parseBrief,recipient,makeMail,submit,formatHtml};
