อัปเดตจาก 0.8.2 หยุด worker และสำรอง View เดิมก่อน ทดสอบ SELECT ใน PREVIEW.txt ถ้าอ่านถูกให้ใช้ MONQFIX.sql.txt เป็น member MONQFIX ใน AIMONLIB/QTEMPSRC และรันคำสั่งด้านล่างครั้งเดียว ไม่ต้อง INSTALL ซ้ำ ย้าย AIMON05 ไป QTEMPSRC และ compile AIMON04 ใหม่เพื่อใช้ path ใหม่สำหรับติดตั้งครั้งต่อไป ตรวจสิทธิ์หลังแก้ View ชื่อฟิลด์ใน AGENT ต้องตรงกับ DDS
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(MONQFIX) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
SELECT MBR, INCIDENT, JOBINFO, LINES FROM AIMONLIB.MONQUEUE;


0.8.3 | SQL source <= 80 columns. Not tested on IBM i.
AIMON 0.8.3 | ฉบับเผยแพร่ ใช้ค่าตัวอย่าง ต้องปรับก่อนติดตั้ง
DEV   AIMON04 CLLE (Queue) | AIMON05 SQL (Claim / Renew / Done)
ย้ายจาก 0.7 ให้หยุด agent สำรองและ compile AIMON04
บน DEV รันเฉพาะ CREATE OR REPLACE PROCEDURE AIMONLIB.AIMON05 จนจบใน AIMON05.sql.txt
ตรวจสิทธิ์และแก้ allowedCallPrograms เป็น AIMONLIB/AIMON04 ไม่ต้อง INSTALL หรือ CONFIG ซ้ำ

ติดตั้งใหม่บน DEV สร้างเฉพาะสิ่งที่ยังไม่มี
CRTLIB LIB(AIMONLIB) AUT(*EXCLUDE)
CRTSRCPF FILE(AIMONLIB/QCLLESRC) RCDLEN(112)
CRTSRCPF FILE(AIMONLIB/QTEMPSRC) RCDLEN(240)
CRTPF FILE(AIMONLIB/QDDMFPRD) RCDLEN(500) MAXMBRS(*NOMAX) AUT(*EXCLUDE)
นำ DEV/AIMON04.clle.txt เข้า QCLLESRC/AIMON04 และ DEV/AIMON05.sql.txt เข้า QTEMPSRC/AIMON05
CRTBNDCL PGM(AIMONLIB/AIMON04) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON04) USRPRF(*USER) AUT(*EXCLUDE)
CALL PGM(AIMONLIB/AIMON04) PARM('INSTALL' '*NONE' '*NONE')
ติดตั้งครั้งเดียวโดยผู้ติดตั้ง จากนั้นดู DEV/AGENT.txt สำหรับ CLAIM, RENEW, DONE
ใช้สิทธิ์ขั้นต่ำ แยก profile ติดตั้งกับ agent และห้าม agent เขียน source ที่ใช้ติดตั้ง
