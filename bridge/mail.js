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
function makeMail(to,id,brief) {
  if(!/^J[0-9]{9}$/.test(id))throw Error('Bad incident ID.');
  recipient({get:()=>to});
  if(!to)throw Error('Missing recipient.');
  // One CL command, no shell substitutions, directives or additional lines.
  const body=brief.normalize('NFC').replace(/[\r\n]+/g,' | ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,' ')
    .replace(/[&$`\\;<>]/g,' ').replace(/ +/g,' ').trim();
  if(!body||body.length>5000||Buffer.byteLength(body)>5000)
    throw Error('Use a shorter redacted brief (5000 UTF-8 bytes after formatting).');
  const quote=s=>"'"+s.replaceAll("'","''")+"'";
  return 'QSYS/SNDSMTPEMM RCP(('+quote(to)+' *PRI)) SUBJECT('+
    quote('AIMON | '+id+' | Incident investigation')+') NOTE('+quote(body)+')';
}
async function submit(c,cl) {
  try {
    const result=await c.runCommand({environment:'ile',command:cl});
    return result?.code===0?'submitted':Number.isInteger(result?.code)?'failed':'unknown';
  }catch { return 'unknown'; }
}
module.exports={recipient,makeMail,submit};
