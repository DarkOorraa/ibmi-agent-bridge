'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const entities={nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",ndash:'–',mdash:'—',rsquo:'’',lsquo:'‘',bull:'•'};
function clean(s){
 return s.replace(/<(?:br\b[^>]*|\/(?:p|li))>/gi,'\x01').replace(/<[^>]*>/g,'')
 .replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(all,k)=>k[0]==='#'?String.fromCodePoint(Number(k.slice(1).replace(/^x/i,'0x'))):entities[k]??all)
 .split('\x01').map(v=>v.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
}
function parse(buf,job){
 const label=/charset\s*=\s*["']?([\w-]+)/i.exec(buf.subarray(0,4096).toString('latin1'))?.[1]||'utf-8';
 const html=new TextDecoder(label,{fatal:true}).decode(buf).replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const r={job,status:'PARSE_ERROR',severity:'UNKNOWN',recovery:[]};
 if(!html.trim())return {...r,status:'EMPTY'};
 const info={},actions=[],levels=[];
 let known=false,invalid=false;
 for(const [table] of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)){
  const rows=[...table.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)].map(([tr])=>
   [...tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m=>clean(m[1]))).filter(row=>row.some(Boolean));
  const head=rows[0]?.[0]||'';
  if(/^name\b/i.test(head)){
   known=true;
   for(const [key,value] of rows)info[key.replace(/\s*\*$/,'').toLowerCase()]=value;
  }else if(/^selection/i.test(head)){
   known=true;
   const severity=rows.some(row=>/^3\.[13]\b/.test(row[2]));
   for(const [mark,name,desc] of rows.slice(1)){
    if(!mark)continue;
    if(!/^x$/i.test(mark)){invalid=true;continue;}
    if(severity&&((/^urgent/i.test(name)&&!/^3\.1/.test(desc))||(/^regular/i.test(name)&&!/^3\.3/.test(desc))))invalid=true;
    if(severity)levels.push(/^3\.[13]\b/.exec(desc)?.[0]);
    else actions.push(name);
   }
  }else if(/^action$/i.test(head)&&/^description$/i.test(rows[0][1])){
   known=true;
   for(const row of rows.slice(1))r.recovery.push(row.filter(Boolean).join(' — '));
  }
 }
 if(!known)return r;
 if((info.name&&info.name.toUpperCase()!==job)||levels.length>1||actions.length>1||invalid)
  return {...r,status:'CONFLICT'};
 Object.assign(r,{application:info['application name'],impact:info.impact,assignee:info['remedy assignee'],
 ci:info['configuration item (ci)'],description:info['job description'],severity:levels[0]||'UNKNOWN',action:actions[0]});
 const valid=info.name&&r.action&&levels[0]&&(!/lvl|level/i.test(r.action)||r.recovery.length);
 r.status=valid?'COMPLETE':Object.values(info).some(Boolean)||actions.length||levels.length||r.recovery.length?'PARTIAL':'EMPTY';
 return r;
}
async function lookup(dir,info){
 if(!dir)return;
 const job=/^READY\s+(?:\d{6}\/[^/\s]+\/)?([A-Z#$@][\w#$@]{0,9})(?:\s+EC=|\s+\d{15}$|\s*$)/i.exec(info)?.[1].toUpperCase();
 if(!job||!path.isAbsolute(dir))return {job:job||'UNKNOWN',status:'PARSE_ERROR',severity:'UNKNOWN'};
 try{
  const files=(await fs.readdir(dir,{withFileTypes:true})).filter(f=>f.isFile()&&f.name.replace(/\.html?$/i,'').toUpperCase()===job&&/\.html?$/i.test(f.name));
  if(files.length!==1)return {job,status:files.length?'CONFLICT':'NOT_FOUND',severity:'UNKNOWN'};
  const file=path.join(dir,files[0].name);
  if((await fs.stat(file)).size>2097152)throw Error();
  return {...parse(await fs.readFile(file),job),file:files[0].name};
 }catch{return {job,status:'PARSE_ERROR',severity:'UNKNOWN'};}
}
function section(r,full){
 const lines=['Runbook '+r.status+' | '+r.job+' | Severity '+r.severity];
 if(full)lines.push(...[r.application,r.impact,r.action,...(r.recovery||[])].filter(Boolean));
 else lines.push('Open full local brief and original runbook before action.');
 return lines.join('\n');
}
module.exports={lookup,parse,section};
