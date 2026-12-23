AIMON PROD 0.8.4 | อัปเกรดจาก 0.8.3
ทดสอบในระบบแยกก่อนใช้จริง หยุด Loop เดิมและ Control-M สำรอง AIMON01/03 และสิทธิ์เดิม
ลง Extension 0.3.5 ก่อน ใช้ DEV 0.8.3 เดิมได้
แทน AIMONLIB ทุกจุดด้วย Library ของระบบ และแทน DEMOSBS ด้วย Subsystem ของงานที่เฝ้า
เก็บค่าจริงของระบบไว้ อย่าเรียก INSTALL หรือ CONFIG ซ้ำ
นำ UPG084.sql.txt เข้า QTEMPSRC(UPG084) เป็น SQL และ AIMON01.clle.txt เข้า QCLLESRC(AIMON01)
สร้าง AIMONLOCK ครั้งเดียว ให้สิทธิ์โปรไฟล์ที่ใช้รัน ตรวจ spool และสิทธิ์หลัง RUNSQLSTM

CRTDTAARA DTAARA(AIMONLIB/AIMONLOCK) TYPE(*CHAR) LEN(1) AUT(*EXCLUDE)
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG084) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
CRTBNDCL PGM(AIMONLIB/AIMON01) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON01) USRPRF(*USER) REPLACE(*YES)
CALL PGM(AIMONLIB/AIMON01)

ตรวจ MONJOB และ MONTX งานใหม่เข้าเกณฑ์ส่งได้ในรอบเดียว ตรวจ ST, TRIES, DUE, DETAIL
หากทดสอบ Loop ให้ compile AIMONLP เพิ่มใน QCLLESRC แล้ว submit แค่หนึ่งครั้ง
AIMONLP เรียก AIMON01 สูงสุด 60 รอบ พัก 60 วินาทีหลังจบรอบ หยุดเมื่อผิดพลาดติดกัน 3 ครั้ง
ห้ามใช้พร้อม Control-M ซึ่งต้องเรียก AIMON01 อย่างเดียว อย่านำ Loop เดิมกลับไปใส่ใน AIMON01
ถ้าต้องย้อนกลับ ให้หยุดงานแล้วคืน AIMON01 และ procedure AIMON03 เดิมจากสำเนา
ติดตั้งใหม่ต้องสร้าง AIMONLOCK เช่นกัน ใช้ขั้นตอนด้านล่างโดยไม่ใช้ UPG084

0.8.4 | SQL source <= 80 columns. Not tested on IBM i.
ติดตั้งค้าง ห้าม INSTALL ซ้ำ ดู RETRY/REPAIR.txt ก่อน / Partial install: see RETRY/REPAIR.txt first.
AIMON 0.8.4 | ฉบับเผยแพร่ ใช้ค่าตัวอย่าง ต้องปรับก่อนติดตั้ง
ก่อน compile แก้ DEMOSBS และช่วงย้อนหลังใน AIMON01 และ AIMON02
แก้ DEMOOUTQ, DEMO TAG, END_MIN และ SEND_MIN อยู่ใน AIMON02
เก็บค่าจริงไว้เฉพาะเครื่อง อย่าเผยแพร่ source ที่แก้แล้ว
PROD  AIMON01 CLLE (Control-M) | AIMON02 CLLE (Setup) | AIMON03 SQL (Monitor)
ย้ายจาก 0.7 ให้สำรองและ compile AIMON02 แทน CL จัดการเดิม ไม่ต้อง INSTALL ซ้ำ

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
กรณี 0.6 ที่ติดตั้งสำเร็จแล้วเท่านั้น ให้หยุด schedule สำรองข้อมูลก่อน
ใช้เฉพาะส่วนตั้งแต่ ALTER TABLE ที่เพิ่ม DDMLIB จนจบใน AIMON03 สำหรับอัปเกรดครั้งเดียว
compile AIMON02 และเปลี่ยน AIMON01 เดิมหลังสำรอง ตรวจ caller เดิมที่ส่ง parameter ให้ย้ายไป AIMON02
ไม่รัน INSTALL เต็มทับของเดิม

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
CONFIG ปิด DDM และ SFTP ทุกครั้ง END_MIN และ SEND_MIN ระบุนาทีจากเที่ยงคืน ไม่รวมจุดสิ้นสุด
CALL PGM(AIMONLIB/AIMON02) PARM('SCAN' '*NONE')
RUNQRY QRYFILE((AIMONLIB/MONJOB))
RUNQRY QRYFILE((AIMONLIB/MONTX))
SCAN เขียน MONCFG, MONEVENT และ MONJOB ไม่ส่งและไม่ตรวจ spool
ตัวอย่าง DEMOSBS ย้อน 20 นาที เว้นนาทีล่าสุด รับงานก่อน 06:00 และส่งก่อน 06:40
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
MYOUTQLIB คือ Library ของ DEMOOUTQ อาจต่างจาก AIMONLIB หากเอาแค่ QPJOBLOG ข้าม SFTPON
การส่งเริ่มรอบถัดไปเฉพาะงานในช่วงสแกนและ retry ที่เข้าเกณฑ์ ไม่ส่งย้อนหลังทั้งหมด
CALL PGM(AIMONLIB/AIMON02) PARM('DDMOFF' '*NONE')
DDMOFF ปิดส่งสำหรับรอบถัดไปและยังคงกวาด ไม่ยกเลิกงานที่เริ่มแล้ว
ตรวจ MONCFG, MONJOB, MONTX และ MONJOB.DETAIL เมื่อพบ error ตรวจ CHECK หรือ COPYING ค้างเอง
ข้อมูลดิบไม่มีการ mask โปรแกรมไม่ส่ง notification เอง ไม่มีการรับประกัน SLA

ท้าย JOBINFO ของ Joblog ใช้รหัสเวลา 15 หลักแทน EC=nn เมื่อคำนวณเวลาได้
9 หลักแรกคือวินาทีตั้งแต่ปี 2020 UTC อีกสองชุดชุดละ 3 หลักคือระยะจากเวลาจบงานถึงเริ่มสแกนและคัดลอก Spool ตามลำดับ
999 คือไม่มีข้อมูลหรือเกิน 998 วินาที ตรวจนาฬิกาและช่วงเปลี่ยน DST ก่อนใช้ประเมิน SLA
