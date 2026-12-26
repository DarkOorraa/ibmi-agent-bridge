AIMON PROD 0.8.5 Phase 1 | อัปเกรดจาก 0.8.4 เท่านั้น
DEV และ Bridge ใช้ชุดเดิม ยังไม่ได้ compile บน IBM i ให้ทดสอบใน library แยกก่อน
หยุด Control-M และ AIMONLP สำรองข้อมูล โครงสร้าง procedure เดิม ค่าตั้งและสิทธิ์
ตรวจ LASTHI, QHST ที่ยังอยู่, งาน NEW, spool WAIT/RETRY และปลายทาง DDM
รอบส่งแรกอาจส่งเมลย้อนหลังหลายฉบับ รุ่นนี้ไม่ลบข้อมูลอัตโนมัติ
เปลี่ยน AIMONLIB ให้ตรงเครื่อง นำ PROD/UPG085.sql.txt เข้า QTEMPSRC(UPG085) ชนิด SQL
ตรวจ syntax ก่อน แล้วรันจริงครั้งเดียว ตรวจ listing และสิทธิ์ทุกขั้น
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG085) PROCESS(*SYN) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG085) PROCESS(*RUN) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)

SELECT ENABLED,LASTRUN,LASTOK,LASTHI,LASTERR,DDMLIB FROM AIMONLIB.MONCFG WHERE ID=1;
ห้าม INSTALL หรือ CONFIG ซ้ำ หาก DDL ค้างใช้ RETRY/CHECK.sql.txt ตรวจและเพิ่มเฉพาะคอลัมน์ที่ขาด
แล้วใช้ RETRY/AIM03FIX.sql.txt สำหรับ procedure อย่างเดียว
เริ่มปิดไว้ก่อน เปิดเมื่อหยุด schedule แล้ว commit ก่อนเรียก ปรับ DEMOSBS เป็น subsystem จริง
UPDATE AIMONLIB.MONCFG SET ENABLED='Y' WHERE ID=1;
CALL AIMONLIB.AIMON03('DEMOSBS',20,'N');
รอบนี้เขียน MONEVENT, MONJOB และ LASTHI แต่ไม่ส่ง ตรวจงานย้อนหลังและ MONTX ก่อนเรียก
CALL PGM(AIMONLIB/AIMON01)
ตรวจ DEV และเมลก่อนเปิด Control-M เรียก AIMON01 ทุก 1–3 นาทีตลอดวัน ห้ามรันซ้อน
AIMONLP ใช้ทดสอบ 60 รอบเท่านั้น ปิดรอบถัดไปด้วย ENABLED='N'
LASTRUN บันทึกเมื่อเข้า procedure แม้ปิดไว้ LASTOK คือสแกนสำเร็จ ไม่ยืนยันการส่ง
LASTERR ล้างเมื่อรอบสำเร็จ ถ้าเข้า procedure ไม่ได้ดู joblog
ยังใช้ CLOCKOK แต่ไม่ใช้ END_MIN/SEND_MIN เก็บ RETENTION=0 ไว้สำหรับระยะถัดไป
อ่านย้อนหลังจาก LASTHI พร้อมช่วงซ้อน เว้นนาทีล่าสุด ตรวจ QHST และพื้นที่ดิสก์
ถ้าเวลาย้อนจน LASTHI เกินเวลาสแกนจะหยุดด้วย 75008 ตรวจ DST และนาฬิกา
Rollback หยุด schedule คืน procedure 0.8.4 และสิทธิ์ ตรวจ cutoff กับ LASTHI ก่อนเปิด
คงคอลัมน์ใหม่ไว้ เมลที่ส่งไปแล้วเรียกคืนไม่ได้

ติดตั้งใหม่เท่านั้น ข้าม UPG085 สร้าง lock หลังสร้าง library และให้สิทธิ์ผู้รัน
CRTDTAARA DTAARA(AIMONLIB/AIMONLOCK) TYPE(*CHAR) LEN(1) AUT(*EXCLUDE)
AIMON 0.8.5 | ฉบับเผยแพร่ ใช้ค่าตัวอย่าง ต้องปรับก่อนติดตั้ง
ก่อน compile แก้ DEMOSBS และช่วงย้อนหลังใน AIMON01 และ AIMON02
แก้ DEMOOUTQ และ DEMO TAG ใน AIMON02
เก็บค่าจริงไว้เฉพาะเครื่อง อย่าเผยแพร่ source ที่แก้แล้ว
PROD  AIMON01 CLLE (Control-M) | AIMON02 CLLE (Setup) | AIMON03 SQL (Monitor)

ยังไม่ผ่านการ compile บน IBM i ทดสอบใน library ใหม่ด้วยข้อมูลจำลองก่อน
ห้าม compile AIMON01 ทับโปรแกรม SQL เดิมของ 0.5 ห้ามรัน INSTALL ทับตารางเดิม
เปลี่ยน AIMONLIB ทุกจุดให้ตรงกันหากใช้ชื่ออื่น ใช้ source ที่อนุมัติและจำกัดสิทธิ์แก้ไข

Control-M เรียกเฉพาะ AIMON01 ตัวเดียวหลัง INSTALL และ CONFIG
นำ PROD/AIMON01.clle.txt เข้า QCLLESRC member AIMON01 type CLLE แล้ว compile
CRTBNDCL PGM(AIMONLIB/AIMON01) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON01) USRPRF(*USER) AUT(*EXCLUDE)
ตั้ง cyclic ตามเวลาท้องถิ่น เผื่อรอบ retry และห้ามรันซ้อน
CALL PGM(AIMONLIB/AIMON01)
ไม่ต้องใส่ PARM หรือทำ loop ใน CL ทดสอบหลัง CONFIG ก่อนเปิด DDM ด้วยคำสั่งเดียวกัน
ถ้ารอบใดล้มเหลวให้แจ้งเตือนและรักษารอบถัดไป ตรวจสิทธิ์ของ user ที่ Control-M ใช้งานจริง
ติดตั้งใหม่ตามข้อ 1-2 ด้านล่างก่อนเรียก AIMON01

1. ทดสอบ SFTP บนเครื่องต้นทาง ใช้ PROD/AIMON02.clle.txt ตัวเดียว
สร้างเฉพาะสิ่งที่ยังไม่มี นำเนื้อหา text เข้า QCLLESRC member AIMON02 type CLLE
CRTLIB LIB(AIMONLIB) AUT(*EXCLUDE)
CRTSRCPF FILE(AIMONLIB/QCLLESRC) RCDLEN(112)
CRTBNDCL PGM(AIMONLIB/AIMON02) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON02) USRPRF(*USER) AUT(*EXCLUDE)
แทนเลขงาน/user/ชื่องานด้วยค่าจริง ใช้พารามิเตอร์ตัวอักษร 2 ตัวทุกครั้ง
CALL PGM(AIMONLIB/AIMON02) PARM('FTPCHECK' '123456/TESTUSR/TESTJOB')
RUNQRY QRYFILE((QTEMP/AIMFTP))
หรือ DSPPFM FILE(QTEMP/AIMFTP) ใน Job เดียวกัน ผลเดิมถูกแทนที่เมื่อเรียก FTPCHECK อีกครั้ง
เห็นเฉพาะ metadata ของ DEMOOUTQ และ DEMO TAG ทุกชื่อไฟล์ ยกเว้น QPJOBLOG
ตรวจ OUTQLIB และ SPLNBR ไม่ต้องสร้าง DDM ไม่อ่านเนื้อหา spool ไม่ต้อง INSTALL
ถ้าไม่มีผลตรวจชื่อ Job สิทธิ์ดู spool และเจ้าของจริง การตรวจนี้ยังไม่กรองเวลาหรือ library

2. ทดสอบ Monitor บนเครื่องต้นทาง
CRTSRCPF FILE(AIMONLIB/QTEMPSRC) RCDLEN(240)
นำ PROD/AIMON03.sql.txt เข้า QTEMPSRC member AIMON03 type SQL ไม่ต้องแก้เครื่องหมายจบคำสั่ง
CALL PGM(AIMONLIB/AIMON02) PARM('INSTALL' '*NONE')
ทำครั้งเดียว ตรวจ listing หากผิดพลาด COMMIT(*NONE) อาจสร้างได้บางส่วน ห้ามรันซ้ำโดยไม่ตรวจ
ตรวจ QTIMZON และเวลาเครื่องให้ตรงกับ QHST ไม่มีการแปลงเวลา
CALL PGM(AIMONLIB/AIMON02) PARM('CONFIG' '*NONE')
CONFIG ปิด DDM และ SFTP ทุกครั้ง เปิดสแกนด้วย SQL แล้ว commit
UPDATE AIMONLIB.MONCFG SET ENABLED='Y' WHERE ID=1;
CALL PGM(AIMONLIB/AIMON02) PARM('SCAN' '*NONE')
RUNQRY QRYFILE((AIMONLIB/MONJOB))
RUNQRY QRYFILE((AIMONLIB/MONTX))
SCAN เขียน MONCFG, MONEVENT และ MONJOB ไม่ส่งและไม่ตรวจ spool
ตัวอย่าง DEMOSBS ย้อน 20 นาที เว้นนาทีล่าสุด ทำงานข้ามวัน
CPF1124 ตำแหน่ง 59 จับคู่ CPF1164 ภาษาอังกฤษ end code ไม่เป็นศูนย์ ข้าม MSGW
ครั้งแรกอ่าน QHST เพิ่ม 24 ชั่วโมง ตรวจภาระเครื่องและเวลาที่รัน ผลว่างนอกช่วงเป็นไปได้
SCAN ไม่ใช่การล็อกชุดส่ง AIMON01 จะสแกนใหม่ด้วย

3. ติดตั้งชุด DEV แยกก่อนเปิดส่ง

4. ภายหลังอนุมัติให้ส่งข้อมูลดิบ ตรวจว่าไม่มีข้อมูลลูกค้าหรือรหัสผ่าน ไม่มี masking
ให้ผู้ดูแลตั้ง DDM ที่ยืนยันตัวตน ป้องกันข้อมูลระหว่างส่ง และตรวจสิทธิ์ทั้งสองฝั่ง
ตรวจ CCSID ความกว้างบรรทัดและสิทธิ์ ADDPFM CPYSPLF CHGPFM
ใช้ DDM ที่สร้างไว้แล้ว ไม่ต้อง CRTDDMF ซ้ำ ตรวจปลายทางก่อนเปิดส่ง
DSPDDMF FILE(AIMONLIB/QDDMFPRD)
ตรวจ remote location และ RMTFILE ต้องตรงกับ DEV AIMONLIB/QDDMFPRD หรือแก้ DEV ให้ตรงก่อน
ต้องเป็น PF รับหลาย member ได้ ใช้เฉพาะชุดนี้ ไม่ใช้ร่วมกับข้อมูลอื่น
DDMON ตรวจว่ามี *FILE เท่านั้น ตรวจปลายทางด้วย DSPDDMF เองก่อนเปิด
CALL PGM(AIMONLIB/AIMON02) PARM('SFTPON' 'MYOUTQLIB')
CALL PGM(AIMONLIB/AIMON02) PARM('DDMON' 'AIMONLIB')
CONFIG ปิด DDM และ SFTP ทุกครั้ง เปิดสแกนด้วย SQL ด้านล่างแล้ว commit
UPDATE AIMONLIB.MONCFG SET ENABLED='Y' WHERE ID=1;
ตรวจงานย้อนหลังทั้งหมดก่อนเปิดส่ง
CALL PGM(AIMONLIB/AIMON02) PARM('DDMOFF' '*NONE')
DDMOFF ปิดส่งสำหรับรอบถัดไปและยังคงกวาด ไม่ยกเลิกงานที่เริ่มแล้ว
ตรวจ MONCFG, MONJOB, MONTX และ MONJOB.DETAIL เมื่อพบ error ตรวจ CHECK หรือ COPYING ค้างเอง
ตัวอย่าง DEMOSBS ย้อน 20 นาที เว้นนาทีล่าสุด ทำงานข้ามวัน

ท้าย JOBINFO ของ Joblog ใช้รหัสเวลา 15 หลักแทน EC=nn เมื่อคำนวณเวลาได้
9 หลักแรกคือวินาทีตั้งแต่ปี 2020 UTC อีกสองชุดชุดละ 3 หลักคือระยะจากเวลาจบงานถึงเริ่มสแกนและคัดลอก Spool ตามลำดับ
999 คือไม่มีข้อมูลหรือเกิน 998 วินาที ตรวจนาฬิกาและช่วงเปลี่ยน DST ก่อนใช้ประเมิน SLA
