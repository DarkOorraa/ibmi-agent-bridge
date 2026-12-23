'use strict';
const fields=/^READY\s+(\d{6})\/([A-Z0-9_#$@]{1,10})\/([A-Z0-9_#$@]{1,10})(?:\s+(?:EC=\d+|(\d{15})))?$/i;
function identity(logs){
 const job=logs.find(l=>l.kind==='job');
 const m=fields.exec(job?.jobInfo?.trim()||'');
 if(!m)return {user:'Unknown'};
 const [,number,user,name,t]=m,info={number,user,name};
 if(t){
  info.end=Date.UTC(2020,0,1)+Number(t.slice(0,9))*1000;
  const delay=Number(t.slice(9,12));
  if(delay!==999)info.scan=info.end+delay*1000;
  if(t.slice(12)!=='999')info.copy=info.end+Number(t.slice(12))*1000;
 }
 // Accept only an explicit submission record naming this exact qualified job.
 const submitters=new Set();
 for(const [,line] of job.lines||[]){
  const match=/\bJob\s+([\w#$@/]+)\s+(?:was\s+)?submitted\b.*?\bby job\s+(\d{6}\/[\w#$@]{1,10}\/[\w#$@]{1,10})(?![\w#$@])/i.exec(line);
  if(match&&match[1].toUpperCase()===[number,user,name].join('/').toUpperCase())submitters.add(match[2]);
 }
 if(submitters.size===1)info.submitter=[...submitters][0];
 return info;
}
function normalize(s){
 return s.replace(/\s*\bRepeat\s+(Evidence|Call|SFTP)\s*:\s*/gi,'\n$1: ')
 .replace(/^Evidence:\s*[JFS]\d{9}(?:\s+L\d+;?){2,},?\s*in time order\.?\s*([^\n]*)$/gim,(_,tail)=>tail.trim()?'Limit: '+tail.trim():'')
 .replace(/^(?:[-*]\s*)?(Call|Evidence|SFTP):/gim,'$1:').trim();
}
function timeline(info,now){
 const fmt=t=>new Date(t).toISOString().slice(11,19);
 const points=[['End',info.end],['Scan',info.scan],['Copy',info.copy],['Queue read',info.read],['AI start',info.ai],['AI end',info.done],['Prepared',now]];
 const parts=points.filter(([,t])=>t).map(([k,t])=>k+' '+fmt(t));
 const seconds=Math.floor((now-info.end)/1000);
 if(info.end&&seconds>=0&&(!info.copy||info.copy<=now)&&(!info.read||(info.copy||info.end)<=info.read)&&seconds<86400)
  parts.push('End to prep '+seconds+'s ('+(seconds<=300?'within':'over')+' 5 min)');
 else parts.push('End to prep unavailable');
 return 'UTC | '+parts.join(' | ');
}
function subject(fields,meta,book,title){
 const id=(fields.get('Error ID')||[]).join(' ').match(/\b[A-Z]{3}[A-Z0-9]{4}\b/)?.[0];
 const name=meta.name||book?.job||'Unknown job';
 const category=(fields.get('Category')?.[0]||'').replace(/[^a-zA-Z0-9 ._()-]/g,' ').replace(/\s+/g,' ').trim().slice(0,52);
 const urgency=book?.severity==='3.1'?'[3.1 URGENT] ':book?.severity==='3.3'?'[3.3] ':'';
 return (urgency+(/Update/.test(title)?'[UPDATE] ':'')+
   (meta.count>1?meta.count+' jobs | Sample ':'')+name+' | '+[id,category].filter(Boolean).join(' ')).replace(/[^a-zA-Z0-9 @#._()|\[\]-]/g,'_').replace(/\s*\|\s*$/,'');
}
function render(id,text,meta,book,html,th,parse){
 const f=parse(normalize(text));
 const rows=[];
 const add=(label,value)=>{if(value)rows.push([label,value]);};
 const get=k=>[...new Set(f.get(k)||[])].join('\n');
 const missing=book?.status==='NOT_FOUND';
 const unknownTarget=/not found|missing (?:call )?target/i.test(get('Category')+' '+get('Root cause'));
 add('Job',meta.name||get('Job')||'Unknown');
 add('Job number',meta.number||get('Job number')||'Unknown');
 add('Job User',meta.user||'Unknown');
 add('Submitted by (log)',meta.submitter||'Unknown');
 add('Incident severity',book?.severity||'UNKNOWN');
 add('Runbook',missing?'NOT_FOUND - verify recovery manually':book?.status||'Disabled');
 for(const k of ['Subsystem','Start','End','Duration','End code','Error ID','Severity','Root program','Failed program','Statement','Confidence'])
  add(k==='Severity'?'Message severity':k==='Failed program'&&unknownTarget?'Failed CALL target':k,get(k));
 const encode=s=>Array.from(String(s),c=>c==='\n'?(html?'<br>':' | '):/^[\x20-\x7e]$/.test(c)&&!/[&<>$;\x60\\"]/.test(c)?c:html?'&#'+c.codePointAt(0)+';':'?').join('');
 const now=Date.now();
 const tr=(en,thai)=>th?thai:en;
 const official=book&&['COMPLETE','PARTIAL'].includes(book.status)?[book.application,book.impact,book.action,...(book.recovery||[])].filter(Boolean).join('\n'):'';
 const heading=(s,color='#143955')=>html?"<p style='background:"+color+";color:white;padding:6px'><b>"+encode(s)+'</b></p>':' | '+s+' | ';
 const section=(name,value,color)=>value?heading(name,color)+encode(value):'';
 const table=(r,compact)=>html&&!compact?"<table width='100%' cellpadding='4' cellspacing='0'>"+r.map(([k,v],i)=>'<tr'+(i%2?" bgcolor='#edf3f7'":'')+'><td><b>'+encode(k)+'</b></td><td>'+encode(v)+'</td></tr>').join('')+'</table>':
   r.map(([k,v])=>encode(k+': '+v)).join(html?'<br>':' | ');
 const calls=f.get('Call')||[];
 const chain=html&&calls.length?"<table border='1' cellpadding='4'><tr><th>Caller</th><th>Target</th><th>Stmt</th><th>Basis</th></tr>"+calls.map(line=>{
  const cells=line.split('|');
  return '<tr>'+(cells.length===4?cells.map(x=>'<td>'+encode(x.trim())+'</td>').join(''):"<td colspan='4'>"+encode(line)+'</td>')+'</tr>';
 }).join('')+'</table>':encode(calls.join('\n'));
 const summary=meta.count>1?'Group '+meta.group+' | '+meta.count+' jobs | Sample '+id+' | '+meta.list:'Incident '+id;
 const short='See saved local report and source runbook for full details.';
 for(const mode of [0,1,2,3,4]){
  const omitted=mode>=3;
  const contents=[
    heading('AIMON | '+summary,book?.severity==='3.1'?'#942d28':'#143955'),table(omitted?rows.slice(0,6):rows,mode>0),
    section(tr('AI assessment','ผลวิเคราะห์ AI'),omitted?short:[get('Summary'),get('Root cause'),get('Contributing factor'),get('Limit')].filter(Boolean).join('\n')),
    !omitted&&chain?heading('Program calls')+chain:'',
    !omitted?section(tr('Evidence','หลักฐาน'),[get('Evidence'),get('SFTP')].filter(Boolean).join('\n')):'',
    official?section('OFFICIAL RECOVERY PROCEDURE',mode===2||mode===4||(!html&&/[^\x20-\x7e\n]|[&<>$;\x60\\"]/.test(official))?short:official,'#006653'):'',
    !omitted?section(tr('AI recommendations','ข้อเสนอแนะจาก AI'),['Impact','Verify on PROD','Recovery','DEV source','DEV data'].map(k=>get(k)?k+': '+get(k):'').filter(Boolean).join('\n')):'',
    section('Sample timeline',timeline(meta,now),'#42586a'),
    encode(' | Verify on PROD before action. DEV findings cannot confirm production data.')
  ].join('');
  const body=html?"<html><body style='font:14px Arial;color:#143955'>"+contents+'</body></html>':contents;
  if(Buffer.byteLength(body)<=5000)return body;
 }
 throw Error('Report too large');
}
module.exports={normalize,identity,render,subject,timeline};
