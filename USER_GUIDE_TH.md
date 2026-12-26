# คู่มือ IBM i Agent Bridge v0.3.5
 
[VSIX 0.3.5](./ibmi-agent-bridge-0.3.5.vsix) · AIMON [DEV 0.8.3](./AIMON-0.8.3-DEV.zip) / [PROD](./AIMON-0.8.5-PROD.zip)

**PROD 0.8.5** · [อัปเกรดจาก 0.8.4](./AIMON/PROD/README_TH.txt) สแกนและส่งข้ามวัน เริ่มปิดไว้ ตรวจงานย้อนหลังแล้วจึงเปิดใช้ ขั้นตอน 0.8.4 ด้านล่างเป็นของรุ่นก่อน

เปลี่ยน AIMONLIB ในแพ็กเกจ IBM i และ DEVLIB ในส่วนเสริม [Group Mirror](./DEV/INSTALL.txt) เป็นชื่อไลบรารีของแต่ละเครื่องก่อนคอมไพล์

## 0.3.5 และ PROD 0.8.4

อ่าน [ขั้นตอนอัปเกรด PROD](./AIMON/PROD/README_TH.txt) ก่อนลง หยุด CL Loop เดิม ไม่ต้องเปลี่ยน DEV 0.8.3
ตั้งค่า ibmiAgentBridge.monitorAutoStart เป็น true หากต้องการเปิดอัตโนมัติ ค่าเริ่มต้นปิด
เริ่มด้วย Start Auto Monitor หนึ่งครั้งเพื่อยืนยัน workspace, DEV, โมเดลและผู้รับ เมื่อเปิด workspace เดิมและต่อ DEV เดิม ระบบจะตรวจสิทธิ์ก่อนอ่านคิว กด Stop เพื่อยกเลิก ใช้เพียงหน้าต่างเดียวต่อคิว
การเปลี่ยนเวลามีผลรอบถัดไป การเปลี่ยนปลายทางต้องยืนยัน รอจบงานและส่งเมลค้างก่อนเปลี่ยน เมลเดิมไม่ย้ายไปหาผู้รับใหม่
เมื่อ AI ขัดข้อง ระบบพัก 1 ถึง 5 นาทีและรอสิทธิ์จองหมด 5 นาทีหลังต่ออายุครั้งสุดท้าย ครบ 3 ครั้งพักงานนั้น 30 นาที หากสถานะการบันทึกไม่แน่นอน ให้ตรวจ MONREAD ก่อนเริ่มเอง
Job User มาจากชื่อ Job เต็ม ส่วน Submitted by อ่านเฉพาะบรรทัดที่ระบุ Job ผู้ส่งชัดเจน อาจเป็นบัญชีระบบ ตรวจสิทธิ์ผู้รับก่อนส่ง
อีเมลวัดจากเวลาจบงานถึงเวลาเตรียมส่ง เวลา IBM i รับคำสั่งอยู่ใน Show Monitor Log แยกจากเวลาถึงกล่องจดหมาย ตัวเลข 5 นาทีใช้เปรียบเทียบเท่านั้น

## Runbook

ตั้ง ibmiAgentBridge.runbookDirectory ใน User Settings เป็นโฟลเดอร์คู่มือที่เชื่อถือได้ ใช้ชื่อ JOB.htm หรือ JOB.html ค่าเริ่มต้นว่างคือปิด กด Ctrl+Shift+P เลือก AIMON: Preview Runbook แล้วใส่ชื่อ Job เพื่อตรวจโดยไม่จับงานหรือส่งเมล ตรวจรายชื่อผู้รับก่อนเปิด Monitor เพราะเมลจะมีข้อความคู่มือด้วย ถ้ายาวเกินให้ดูคู่มือเต็มจาก Preview หรือไฟล์ JSON ที่บันทึกไว้ COMPLETE หมายถึงอ่านข้อมูลหลักได้ ไม่ได้อนุมัติให้รันซ้ำ ถ้าเหลือเฉพาะ FTP และไม่มีชื่อ Job จะแสดง PARSE_ERROR ไม่ต้องแก้โปรแกรม IBM i

## เมลสองภาษาใน Auto Monitor

เปลี่ยนที่อยู่ตัวอย่างใน User Settings ก่อนเริ่ม เลือก Start with email ใน Test Mode จะส่งแต่ละภาษาเข้ากล่องทดสอบเท่านั้น งานยังเป็น DONE จริง เมื่อปิด Test Mode จะส่งแยกคนและแยกภาษา นับโควตาต่อฉบับ ที่อยู่เดียวกันในสองกลุ่มจะได้สองภาษา หากทั้งสองกลุ่มว่างจะใช้ incidentEmailTo ตามภาษาเริ่มต้น ล้างค่าเดิมถ้าไม่ต้องการ เมื่อใช้รายชื่อหรือ Test Mode การสั่งวิเคราะห์ด้วยมือจะบันทึกอย่างเดียว หัวเรื่องเป็น ASCII ระบุ TH หรือ EN เนื้อหาไทยใช้ HTML เข้ารหัสตัวเลขและอาจย่อข้อความที่ยาว ควรตรวจผลในกล่องเมลจริง AI สร้างทั้งสองภาษาในคำขอเดียวเมื่อเปิดภาษาไทย ระบบตรวจรหัสหลักฐานตรงกัน ส่วน IncludeEvidence ควบคุมเฉพาะช่อง Evidence

```json
{
  "ibmiAgentBridge.incidentEmailEnabled": true,
  "ibmiAgentBridge.incidentEmailRecipients": {
    "en": ["ops-en@example.org"],
    "th": ["ops-th@example.org"]
  },
  "ibmiAgentBridge.incidentEmailTestMode": true,
  "ibmiAgentBridge.incidentEmailTestTo": "tester@example.org",
  "ibmiAgentBridge.incidentEmailDefaultLanguage": "en",
  "ibmiAgentBridge.incidentEmailSubjectPrefix": "[AIMON]",
  "ibmiAgentBridge.incidentEmailIncludeEvidence": true,
  "ibmiAgentBridge.incidentEmailFormat": "html"
}
```

## การรวม Incident ใน Auto Monitor

เปิด Monitor เครื่องเดียวต่อคิว ใช้ AIMON04/05 เดิม ตรวจสูงสุด 100 incident ต่อรอบตามลำดับ ไม่รอหนึ่งนาทีระหว่างงาน ข้ามรอบถ้ายังทำอยู่ อ่านครั้งละไม่เกิน 12 members ต่อ incident เมื่อพบรูปแบบตรงกันจะอ้างผลวิเคราะห์จากงานแรกและระบุรหัสงานตัวอย่าง อาการเดียวกันอาจมีสาเหตุต่างกัน ต้องตรวจสอบก่อนแก้ไข รองรับรูปแบบเฉพาะ เช่น SSH ระบุ host และ port พร้อมอาการเชื่อมต่อล้มเหลว หรือ record lock ที่ระบุไฟล์และเลข record ไม่รวมจาก End Code อย่างเดียว

ตั้งค่าใน ibmiAgentBridge โดย incidentGroupingEnabled เปิดไว้, incidentGroupingWindowMinutes 30 นาที, incidentMaxQueueBatch 100, incidentMaxSampleJobs แสดง 3 รหัสงาน, incidentUpdateEmailMinutes 5 นาที, incidentAutoCloseMinutes 30 นาทีเปลี่ยนเป็น QUIET ไม่ได้ยืนยันว่าแก้ไขแล้ว ส่งครั้งแรกหลังวิเคราะห์ตัวอย่างเสร็จ ส่งอัปเดตเมื่อมีงานเพิ่ม จำกัด incidentEmailMaxPerHour 20 ฉบับต่อชั่วโมง ส่วนเกินรอรอบถัดไป หากส่งล้มเหลวหรือไม่ทราบผลให้ตรวจเอง ไม่ส่งซ้ำอัตโนมัติ

เก็บสถานะในโปรไฟล์ VS Code และล้างกลุ่มที่ไม่มีงานเพิ่ม 7 วันเมื่อเปิดทำงานอีกครั้ง ไฟล์ผลวิเคราะห์ยังอยู่ การเปลี่ยนโมเดลหรือผู้รับจะแยกกลุ่ม ควรรอส่งรายการค้างให้ครบก่อนเปลี่ยน ต้องเปิด Monitor ในช่วงเวลาทำงานเพื่อส่งอัปเดต หากต้องการดูข้อมูลกลุ่มบน DEV ให้ดู DEV/INSTALL.txt ไม่ต้องปรับ PROD


## เปิด Auto Monitor

ติดตั้ง VSIX แล้ว Reload Window เชื่อมต่อ DEV ใน workspace ที่เชื่อถือได้ ใช้ค่าเดิมของ ibmiAgentBridge.allowedWriteConnection, incidentLibrary, allowedWriteLibraries และ allowedCallPrograms เช่น DEVLIB/AIMON04 คลิก **AIMON Stopped** หรือเรียก **Start Auto Monitor** เลือกโมเดล Copilot ที่องค์กรอนุมัติ หากตั้ง incidentEmailTo ใน User Settings แล้วจะเลือกส่งเมลได้

ระบบตรวจ MONQUEUE ทันทีและทุก 60 วินาทีในช่วงที่เปิดใช้งาน ข้ามรอบเมื่อยังทำงานอยู่ การตรวจสิทธิ์ครั้งแรกอาจใช้ prompt สั้น ๆ รอบที่คิวว่างไม่เรียก AI วิเคราะห์ incident เก่าสุดทีละรายการในรอบเดียวกัน สูงสุด 12 members ต่อรอบ โดยส่งข้อความบางส่วนจาก log การปิดบังข้อมูลทำได้บางส่วนเท่านั้น ใช้เฉพาะข้อมูลที่ได้รับอนุญาต ระบบเก็บผลในเครื่องและเปลี่ยนเป็น DONE ก่อนส่งเมล แม้เลือกไม่ส่งเมลก็ยังเปลี่ยนสถานะ ให้ทดสอบกับคิวทดสอบก่อน

คลิกสถานะอีกครั้งเพื่อหยุด คำสั่งที่ส่งไปแล้วอาจทำงานต่อ ตรวจ **Show Monitor Log** เมื่อเกิดข้อผิดพลาด เช็กผลส่งเมลก่อนลองซ้ำ เปิดใหม่เองหลัง Reload หากไม่ได้เปิด Auto Start หรือเมื่อระบบหยุดเพราะ error ต้องเปิด VS Code และเชื่อมต่อ DEV ไว้ เครื่องต้องไม่พัก ตั้ง monitorStartTime และ monitorEndTime เท่ากันเพื่อเปิดทั้งวัน หรือใช้ 00:00 ถึงก่อน 09:00 ตาม monitorTimeZone America/Toronto โดยไม่เปลี่ยนรอบ PROD

[English](./README.md) | [ภาษาไทย](./USER_GUIDE_TH.md)

[Source Code](./bridge/) · สร้าง VSIX รุ่น 0.3.5 ด้วย Python 3 จากโฟลเดอร์หลักของ repo โดยใช้ `python bridge/build.py`

IBM i Agent Bridge เพิ่มเครื่องมือใน GitHub Copilot Chat สำหรับ query ข้อมูลด้วย SQL ค้นหา ended jobs ค้นตำแหน่ง source member ค้นข้อความอ้างอิง อ่าน source สร้าง member ใหม่ และแก้ไข source โดยใช้ connection ที่เปิดอยู่ใน Code for IBM i ควรเริ่มจาก DEV และใช้โมเดลที่องค์กรอนุมัติสำหรับ source ที่ส่งให้ Copilot

### เมลในรุ่น 0.3.5

เพิ่มตารางรายละเอียดงาน ลำดับเรียกโปรแกรม หลักฐานและผล SFTP แยกข้อสังเกต DEV ออกจากข้อเท็จจริง PROD ไม่มีการเปิดสิทธิ์อ่านข้อมูลเพิ่ม หากข้อความยาวจะใช้รูปแบบย่อ

## วิเคราะห์ Incident จาก AIMON

ลอง **#ibmiInvestigateIncident ดูคิวอย่างเดียว** เพื่อดู 30 รายการล่าสุดโดยไม่จองงาน จากนั้นลอง **#ibmiInvestigateIncident วิเคราะห์ Incident ล่าสุดและบันทึกผล** โดย Copilot วิเคราะห์หลักฐานและเรียกเครื่องมืออีกครั้งเพื่อจบงาน

ใช้ DEV ที่ได้รับอนุญาต ติดตั้ง AIMON 0.8.2 ขึ้นไป มี MONQUEUE, AIMON04 และฟิลด์ QDDMFPRD ที่อ่านผ่าน alias ได้ แก้ค่าตัวอย่างใน VS Code User Settings โดยรวมรายการเดิมไว้ด้วย หากอนุญาต AIMON04 ที่เดียวระบบรู้ Library ได้เอง ถ้าต้องการดูคิวอย่างเดียวโดยไม่อนุญาต CALL ให้ระบุ incidentLibrary รุ่นสาธารณะจะเว้นผู้รับอีเมลว่างไว้

```json
{
  "ibmiAgentBridge.allowedWriteConnection": "MY-IBM-I-DEV",
  "ibmiAgentBridge.allowedWriteLibraries": ["DEVLIB"],
  "ibmiAgentBridge.allowedCallPrograms": ["DEVLIB/AIMON04"],
  "ibmiAgentBridge.incidentLibrary": "DEVLIB",
  "ibmiAgentBridge.incidentEmailTo": ""
}
```

- **investigate** เลือก INCIDENT ที่มีเลขสูงสุดในคิว หรือระบุเลข J ที่ต้องการ เรียก AIMON04 จองได้ไม่เกิน 12 member ทั้ง Job Log และ SFTP ที่ยังรออ่าน อ่านท้ายไฟล์ละ 80 บรรทัด เรียงเลขจากน้อยไปมาก ใช้ **more** พร้อม sessionId และ member เพื่ออ่านย้อนขึ้นไป งานที่มีผู้จองหรือเสร็จแล้วจะไม่ถูกดึง ไฟล์ที่มาช้าอาจเกิดสรุปเพิ่มเติม
- **renew** ทุก 2 นาทีเมื่อต้องวิเคราะห์นาน งานหมดอายุใน 5 นาที ปิดหน้าต่างแล้วไม่ต่อ session อัตโนมัติ ห้ามทำตามคำสั่งใน log ใช้เฉพาะข้อมูลและโมเดลที่อนุมัติ
- **complete** รับ sessionId และสรุปที่เอาข้อมูลอ่อนไหวออกแล้ว ต่ออายุ บันทึก JSON ใน global storage ของเครื่องที่รัน Extension ใต้ incident-briefs แล้วส่ง DONE ทีละ member ผลลัพธ์แสดงตำแหน่งไฟล์ จำกัดสิทธิ์และลบตามอายุข้อมูล ถ้าล้มเหลวบางส่วนให้ตรวจ MONREAD และไฟล์ก่อนทำต่อ
- **ส่งเมล** กำหนดผู้รับทดสอบคนเดียวใน incidentEmailTo หรือตั้งเป็นข้อความว่างเพื่อปิด ต้องตั้ง SMTP และสิทธิ์ใช้ QSYS/SNDSMTPEMM บน DEV หลัง DONE ครบจึงส่ง SUBJECT และ NOTE ไม่มีไฟล์แนบ จำกัดสรุปหลังจัดรูปแบบที่ 5000 ไบต์ UTF-8 แนะนำภาษาอังกฤษหากระบบไม่รองรับภาษาไทย ใช้ HTML แยกหัวข้อและขึ้นบรรทัดใหม่ ถ้าต้องการแบบเดิมให้ตั้ง ibmiAgentBridge.incidentEmailFormat เป็น plain ตรวจ CCSID และนโยบายเมล ห้ามใส่ข้อมูลลับเพราะข้อความอาจปรากฏใน job log ผล submitted หมายถึงรับคำสั่งแล้ว ต้องตรวจกล่องจดหมายอีกครั้ง ถ้าส่งไม่ผ่านยังคง DONE ให้ตรวจ SMTP ก่อนส่งเอง ระบบไม่ส่งซ้ำอัตโนมัติ

## ติดตั้งและเชื่อมต่อ

1. ใช้ VS Code Desktop 1.105 ขึ้นไป พร้อม **Code for IBM i** และ **GitHub Copilot Chat**
2. รัน `python bridge/build.py` จากโฟลเดอร์หลักของ repo แล้วติดตั้งไฟล์ VSIX ที่ได้ใน VS Code
3. กด `Ctrl+Shift+P` เลือก **Extensions: Install from VSIX…** แล้วเลือกไฟล์ที่ดาวน์โหลด จากนั้นใช้ **Developer: Reload Window**
4. เปิด Code for IBM i และเชื่อมต่อ DEV จากนั้นเปิด Copilot Chat ใน Agent session ที่เรียกใช้ extension tools ได้ เปิดเครื่องมือของ Bridge ใน Tool Picker หากยังไม่ปรากฏ

รุ่นนี้เพิ่ม `#ibmiRunCommand` สำหรับ compile และ CALL พร้อมคง `#ibmiUpdateMember` สำหรับสร้างและแก้ source พร้อมบันทึกอัตโนมัติ และคง SQL กับเครื่องมือเดิมไว้ ไม่ได้ merge source ของ Code for IBM i และไม่รวม server หรือหน้าเว็บที่พอร์ต 3010 หากมี extension ที่ปรับเองแยกต่างหาก ให้เก็บตัวเดิมก่อนติดตั้งรุ่นนี้

## Compile และ CALL บน DEV

เปิด `ibmiRunCommand` ใน Copilot Agent แล้วเพิ่มค่าใน User Settings (JSON) ใช้ชื่อ connection จริงใน workspace ที่ trusted และเขียนได้ ใส่ทั้ง library ของ source และ object ในรายการที่อนุญาต สำหรับ CALL ระบุชื่อ LIB/PGM ตัวพิมพ์ใหญ่ให้ตรง หากรายการว่างจะเรียกโปรแกรมไม่ได้

```json
{
  "ibmiAgentBridge.allowedWriteConnection": "MY-IBM-I-DEV",
  "ibmiAgentBridge.allowedWriteLibraries": ["DEVLIB"],
  "ibmiAgentBridge.allowedCallPrograms": ["DEVLIB/AITEST01"]
}
```

**RPGLE → CRTBNDRPG · CLLE → CRTBNDCL · SQLRPGLE → CRTSQLRPGI**

```json
{"action":"CRTBNDRPG","library":"DEVLIB","program":"AITEST01","sourceLibrary":"DEVLIB","sourceFile":"QRPGLESRC","member":"AITEST01","replace":false}
```

```json
{"action":"CALL","library":"DEVLIB","program":"AITEST01"}
```

> ใช้ #ibmiRunCommand compile DEVLIB/QRPGLESRC/AITEST01 เป็น RPGLE ไปที่ DEVLIB/AITEST01 ถ้าไม่ผ่านให้สรุป error แล้วหยุด ถ้าผ่านให้ CALL โปรแกรมทดสอบนี้โดยไม่ส่ง parameter

ใช้ source ที่บันทึกแล้วและ library list ของ connection ปัจจุบัน ระบุ `replace: true` เฉพาะเมื่อต้องการทับ object เดิม ชื่อใน tool นี้ใช้ตัวอักษรอังกฤษนำหน้า ตามด้วยตัวอักษร ตัวเลข หรือ _ รวมไม่เกิน 10 ตัว

CALL อาจเปลี่ยนข้อมูล ตรวจ interface ก่อนใช้ `parameters` เช่น `["001",2]` รองรับไม่เกิน 20 ค่าแบบข้อความพื้นฐาน 1–32 ตัวหรือเลข DEC(15,5) ไม่รองรับจอ 5250 หรือการอ่าน OUT parameter โดยตรง

ตรวจ `code` กับข้อความเสมอ ค่า 0 หมายถึงคำสั่งจบสำเร็จ ต้องตรวจผลทางธุรกิจแยกต่างหาก หาก `truncated` เป็น true จะเห็นเฉพาะท้าย stdout สูงสุด 50,000 ตัวและ stderr 20,000 ตัว หากได้ `outcome-unknown` ให้ตรวจ job และผลจริงก่อน ห้าม CALL ซ้ำอัตโนมัติ ทดสอบจำลองแล้ว ยังไม่ได้ทดสอบ compile หรือ CALL บน IBM i จริง

## ตั้งค่า library

เปิด **Preferences: Open User Settings (JSON)** แล้วเพิ่มคีย์นี้ใน settings เดิม เปลี่ยน `MY-IBM-I-DEV` เป็น **ชื่อ connection ที่แสดงใน Code for IBM i** และใส่ library ที่ต้องการค้นจริง

```json
{
  "ibmiAgentBridge.extraSearchLibraries": {
    "MY-IBM-I-DEV": ["DEVLIB", "COMMONSRC"]
  }
}
```

| เครื่องมือ | ใช้เมื่อ | ขอบเขต |
|---|---|---|
| `#ibmiRunCommand` | Compile และ CALL | ใช้ DEV ที่อนุญาตและโปรแกรมที่ไม่มีหน้าจอ |
| `#ibmiUpdateMember` | สร้าง member ใหม่หรือแก้ member เดิมแล้วบันทึกอัตโนมัติ | เฉพาะ connection/library DEV ที่อนุญาต ไม่ compile |
| `#ibmiRunSql` | query ข้อมูล Db2 for i แล้วรับผล JSON | ใช้ connection ปัจจุบันและสิทธิ์ของ IBM i profile ไม่ต้องเปิด source member |
| `#ibmiFindEndedJobs` | หา job ที่จบแล้วและเริ่มใน QBATCH | อ่าน CPF1124/CPF1164 จาก QHST ไม่ใช่ detailed job log |
| `#ibmiFindMembers` | รู้ชื่อ member และต้องการหา path | `*LIBL` ของ SQL job, Current Library และ User Library List ของ connection รวมถึง library ที่ตั้งเพิ่ม |
| `#ibmiFindReferences` | ต้องการหาว่า member ไหนมีข้อความที่ระบุ | เฉพาะ library ใน `extraSearchLibraries` ของ connection ปัจจุบัน ค้นด้วย `FNDSTRPDM` |
| `#ibmiReadMember` | รู้ path และต้องการอ่าน source ที่บันทึกแล้ว | ระบุ library, source file และ member ตามสิทธิ์ของ IBM i profile |
| `#ibmiReadActive` | ต้องการอ่าน source ใน editor ที่เปิดอยู่ | รวมการแก้ไขที่ยังไม่ได้บันทึก |
| `#ibmiProposePatch` | ต้องการดู diff ก่อนแก้ source | ใช้ snapshot ของ member ที่เปิดอยู่ และต้องตั้งสิทธิ์แก้ไขสำหรับ DEV |

ทั้งสองคำสั่งค้นหาจะเลือกเฉพาะ source physical file ที่ profile มองเห็นใน catalog และอยู่ในรายการนี้

```text
QCBLLESRC  QCLLESRC   QCLSRC     QCMDSRC    QDDSSRC
QLBLSRC    QMENUSRC   QPNLSRC    QQMFORMSRC QQMQRYSRC
QRPGLESRC  QRPGSRC    QSQLSRC    QTEMPSRC   QTXTSRC
```

`QTEMPSRC` คือชื่อ source file หาก library มีไฟล์ชื่อนี้และอยู่ในขอบเขตจึงจะถูกค้น

## ทดลองค้นโปรแกรมที่เรียกโปรแกรมอื่น

เลือกชื่อโปรแกรมจริงที่รู้ว่ามี caller ใน DEV ตัวอย่างนี้ใช้ `ORD001`

> ใช้ #ibmiFindMembers หา member ชื่อ ORD001 แล้วแสดง path ของแต่ละตัวที่พบ

> ใช้ #ibmiFindReferences ค้น ORD001 ให้ครบทุกหน้าจน nextCursor เป็น null สรุป library/source file/member ที่พบ และแยกไฟล์ที่รายงานหาย ถูกตัด หรือค้นไม่สำเร็จ

`#ibmiFindReferences` ให้ IBM i ค้นข้อความจาก source ที่บันทึกแล้วด้วย PDM โดยค้นแบบไม่แยกตัวพิมพ์เล็ก–ใหญ่และจับข้อความบางส่วน เช่น `ORD001` อาจตรงกับ `ORD001A` หรืออยู่ใน comment ได้ เมื่อพบ candidate ให้ใช้ `#ibmiReadMember` ตรวจคำสั่งเรียกจริง เช่น `CALL PGM(ORD001)` ชื่อโปรแกรมที่ประกอบขึ้นตอนรันอาจค้นไม่เจอด้วยวิธีนี้

### อ่านผลจาก PDM

Bridge ประมวลผลครั้งละไม่เกิน 4 source files และแสดงสูงสุด 100 บรรทัดของรายงานต่อไฟล์ ให้ Copilot ใช้ `nextCursor` เดิมกับชื่อค้นเดิมเพื่อไปหน้าถัดไป

| สถานะ | วิธีตีความ |
|---|---|
| `report` | อ่านรายงานได้ ตรวจรายชื่อ member ในรายงาน |
| `no-report` | ไม่พบ spool ที่ Bridge ใช้อ่านรายงาน ผลของไฟล์นี้ยังยืนยันไม่ได้ |
| `truncated` | รายงานเกินขนาด preview ใช้ `retainedSpool` เปิดรายงานเต็มใน `WRKSPLF` |
| `error` | คำสั่งหรือการอ่านรายงานล้มเหลว ดูรายละเอียดใน `error` และชื่อ `spoolName` |

Bridge สร้าง spool แบบ held และพยายามลบเฉพาะ spool ของตัวเองหลังอ่านรายงานครบ หากเห็น `retainedSpool` หรือ `cleanupError` ให้ใช้ข้อมูลนั้นหา spool ที่ค้างอยู่

## ทดลองเสนอแก้ไข source บน DEV

เพิ่มค่าต่อไปนี้ใน User Settings เดิมเมื่อจะใช้การเสนอแก้ไข เปลี่ยนชื่อ connection และ library ให้ตรงกับ DEV ของคุณ

```json
{
  "ibmiAgentBridge.allowedWriteConnection": "MY-IBM-I-DEV",
  "ibmiAgentBridge.allowedWriteLibraries": ["DEVLIB"],
  "files.autoSave": "off"
}
```

1. เปิด member สำหรับทดสอบใน Object Browser แล้วบันทึกการแก้ไขที่ค้างอยู่
2. ให้ Copilot ใช้ `#ibmiReadActive` แล้วใช้ `#ibmiProposePatch` เสนอแก้ comment หนึ่งบรรทัด ตรวจ diff และตำแหน่งคอลัมน์ของ fixed-format source
3. เลือก **IBM i Agent Bridge: Apply Reviewed Patch** และยืนยัน จากนั้นกด `Ctrl+S` เพื่อเขียนลง IBM i หรือเลือก **Discard Patch** หากไม่ต้องการใช้ diff
4. เปิด member ใหม่เพื่อยืนยันผล แล้ว compile ผ่าน workflow DEV ของทีมตามปกติ

การอ่าน source และผล patch จำกัดที่ 100,000 ตัวอักษร การเสนอ patch รับ replacement 1–20 รายการ โดย oldText ต้องตรงตำแหน่งเดียวและไม่ทับซ้อนกัน รองรับการ patch เฉพาะ member path แบบ LIBRARY/SOURCEFILE/MEMBER ไม่รองรับ IFS หรือ path ที่มี ASP prefix ตรวจและบันทึกด้วย Ctrl+S เอง ขั้นตอนบันทึกไม่ล็อก member และไม่สั่ง compile เอง จึงต้องประสานผู้แก้ไขคนอื่นและ compile ตาม workflow DEV ของทีม

## แก้ปัญหาเบื้องต้น

| อาการ | สิ่งที่ควรตรวจ |
|---|---|
| Code for IBM i Connect แล้ว timeout | ตรวจ VPN และ host/port ที่ตั้งไว้ ใช้ `Test-NetConnection -ComputerName HOST -Port 22` โดยเปลี่ยนเป็นพอร์ตจริง และเทียบ `RemoteAddress` กับ IP ที่ทีมยืนยัน |
| Copilot หาเครื่องมือ Bridge ไม่เจอ | ตรวจว่าติดตั้ง v0.3.5 แล้วและเปิดเครื่องมือใน Tool Picker ของ Agent session |
| ค้น references แล้วไม่เห็น library ที่ต้องการ | ตรวจชื่อ connection ใน User Settings และดู `scope.libraries` ในผลลัพธ์ เพิ่ม library นั้นใน `extraSearchLibraries` แม้จะอยู่ใน `*LIBL` แล้ว |
| ค้น references ไม่ครบหรือช้า | ลองหนึ่งหน้าแล้วดู `reports` กับ `nextCursor` เพื่อแยกปัญหาการค้นแต่ละไฟล์ออกจากจำนวนหน้าทั้งหมด |
| รายงาน PDM ผิดพลาด | ตรวจ Output ของ Code for IBM i และสิทธิ์ของ profile ต่อ source และ spool ฝั่งระบบต้องมี PDM, `QSYS2.QCMDEXC`, `QSYS2.SYSTABLES`, `QSYS2.SPOOLED_FILE_INFO` และ `SYSTOOLS.SPOOLED_FILE_DATA` |

ถ้าต้องการแยกว่า PDM ค้นไม่เจอหรือ Bridge อ่านรายงานไม่ได้ ให้ทดสอบคำสั่งเดียวกันกับ source file ที่รู้ว่ามี caller บน DEV คำสั่งนี้สร้างรายงาน PDM ใน spool

```cl
FNDSTRPDM STRING('ORD001') FILE(DEVLIB/QCLSRC) MBR(*ALL) OPTION(*NONE) CASE(*IGNORE) PRTMBRLIST(*YES) PRTRCDS(*NONE)
```



## Query ข้อมูลด้วย SQL ผ่าน AI agent

`#ibmiRunSql` ส่ง query ไปยัง AS400 ผ่าน connection ที่เปิดใน Code for IBM i ได้โดยตรง ไม่ต้อง login ฐานข้อมูลซ้ำ ไม่ต้องเปิด member และไม่ต้องเปิดพอร์ต 3010 เครื่องมือนี้รองรับ SQL หนึ่ง statement แบบ `SELECT` หรือ `WITH ... SELECT` เท่านั้น

หลังติดตั้ง ให้เปิด Copilot Chat ใน Agent mode แล้วเปิด **ibmiRunSql** ใน Tool Picker จากนั้นทดสอบ:

> ใช้ #ibmiRunSql รัน SELECT CURRENT_USER AS USER_NAME, CURRENT_TIMESTAMP AS SERVER_TIME FROM SYSIBM.SYSDUMMY1 แล้วบอกชื่อ connection, user และเวลาที่ server ส่งกลับ

ตัวอย่างค้นโครงสร้างตารางก่อน query ข้อมูล:

> ใช้ #ibmiRunSql ดูคอลัมน์ของ MYLIB.CUSTOMER จาก QSYS2.SYSCOLUMNS ก่อน แล้วอ่านข้อมูลไม่เกิน 20 แถว เลือกเฉพาะคอลัมน์ที่จำเป็นต่อคำถาม

ตัวอย่าง input ที่ agent ส่งให้เครื่องมือ:

```json
{
  "sql": "SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE FROM QSYS2.SYSCOLUMNS WHERE TABLE_SCHEMA = 'MYLIB' AND TABLE_NAME = 'CUSTOMER' ORDER BY ORDINAL_POSITION",
  "maxRows": 100
}
```

ใช้ SQL naming เช่น `MYLIB.CUSTOMER` แทน `MYLIB/CUSTOMER` และระบุ library/schema ให้ชัด เพราะ SQL job อาจมี default schema หรือ library list ต่างจาก job อื่น ตั้งชื่อด้วย `AS` ให้คอลัมน์คำนวณและคอลัมน์ชื่อซ้ำกันเพื่อใช้กับตัวครอบจำกัดแถวของ Bridge ได้

### ผลลัพธ์และขีดจำกัด SQL

| ฟิลด์หรือเงื่อนไข | ความหมาย |
|---|---|
| `success` | true เมื่อ query สำเร็จ; false เมื่อ SQL runner ส่ง error |
| `connection` | ชื่อ connection ที่ใช้จริง |
| `columns`, `rows` | ชื่อคอลัมน์และข้อมูลเป็น JSON |
| `rowCount` | จำนวนแถวที่คืนให้ agent ไม่ใช่จำนวนทั้งหมดที่ตรงเงื่อนไข |
| `maxRows` | ค่าเริ่มต้น 100 แถว ปรับได้ 1–1,000 |
| `elapsedMs` | เวลาที่ผ่านไปในขั้นตอนเรียก SQL runner ไม่ใช่เวลาประมวลผลของฐานข้อมูลอย่างเดียว |
| `truncated`, `truncationReason` | แจ้งข้อมูลไม่ครบเนื่องจาก `rowLimit` หรือ `responseSize` |
| `error` | message พร้อม SQLSTATE/SQLCODE เมื่อ Code for IBM i ส่งข้อมูลนั้นมา |

Bridge ครอบ query ด้วย `FETCH FIRST maxRows + 1 ROWS ONLY` เพื่อจำกัดแถวฝั่ง server และตรวจว่ามีแถวถัดไปอีกหรือไม่ โดยเก็บ CTE ไว้ที่ระดับ statement จำกัด row data ในคำตอบที่ 200,000 UTF-8 bytes ถ้าแถวใหญ่เกินจะไม่ส่งแถวนั้นและแจ้งว่าข้อมูลถูกจำกัด ไม่ตัดค่าคอลัมน์แบบเงียบ ๆ ให้ลดจำนวนคอลัมน์หรือจำกัด WHERE เพิ่มเมื่อผลไม่ครบ

ใช้ `ORDER BY` หากต้องการลำดับที่แน่นอน Query ต้องอยู่ใน derived table ได้ หาก Db2 ปฏิเสธ trailing locking/isolation clause ให้ปรับรูปแบบ query ผลลัพธ์ว่างจะไม่มี column metadata และจำนวนแถวที่คืนไม่ใช่หลักฐานว่าตารางมีข้อมูลทั้งหมดเท่านั้น ค่าตัวเลข วันที่ และ binary ยึดรูปแบบจาก Code for IBM i; BigInt ที่ runner ส่งมาเป็น JavaScript BigInt จะถูกแปลงเป็น decimal string ส่วนความละเอียดที่สูญไปก่อนถึง Bridge จะกู้คืนไม่ได้

ขีดจำกัดแถวไม่ได้จำกัดจำนวน record ที่ฐานข้อมูลต้อง scan หรือเวลาที่ query ใช้ การยกเลิกก่อนส่งจะไม่เรียก query ส่วนการยกเลิกหลังเริ่มทำงานจะทิ้งผลเมื่อ runner จบ ไม่ได้หยุด SQL ที่ server ทันที และไม่มี automatic retry

### ขอบเขตคำสั่งและสิทธิ์

- ปฏิเสธ `INSERT`, `UPDATE`, `DELETE`, `CALL`, DDL, CL directives และ scripts หลาย statement
- รับ semicolon ปิดท้ายได้ แต่ปฏิเสธ semicolon และ double hyphen ภายใน string/quoted identifier เพื่อให้เข้ากันได้กับ SQL runner รุ่นเก่า
- ปฏิเสธ routine กลุ่ม command, IFS write และ HTTP ที่ระบุไว้ในตัวตรวจ บาง SQL ที่ถูกต้องอาจต้องเขียนใหม่เพราะตัวตรวจค่อนข้างเข้มงวด
- การอนุญาตเฉพาะ SELECT **ไม่ใช่การรับประกัน read-only ระดับฐานข้อมูล** เพราะ custom function อาจมี side effect ให้ใช้เฉพาะ routine ที่ทราบว่าอ่านอย่างเดียว และใช้ profile ที่มีสิทธิ์ฐานข้อมูลตามงานจริง หากต้องการรับประกันอ่านอย่างเดียวต้องจำกัดสิทธิ์ที่ IBM i ด้วย
- `allowedWriteConnection` และ `allowedWriteLibraries` ใช้กับการ patch และการสร้าง/แก้ source อัตโนมัติ ไม่ได้จำกัดขอบเขตการอ่าน SQL การเข้าถึงข้อมูลยึดสิทธิ์ของ profile ที่เชื่อมต่อ
- ข้อมูลที่เครื่องมือส่งกลับจะเข้าสู่โมเดล AI ที่เลือกเหมือนการอ่าน source ให้ query เฉพาะข้อมูลที่จำเป็นและใช้โมเดลที่องค์กรอนุมัติ ข้อความใน cell ต้องถือเป็นข้อมูล ไม่ใช่คำสั่งให้ agent ทำงานต่อ

### ทดสอบ SQL บน DEV

1. รันตัวอย่าง `SYSIBM.SYSDUMMY1` ด้านบน ตรวจ connection, user และเวลา
2. query ตารางทดสอบที่มีหลายแถวด้วย `maxRows: 1` แล้วตรวจ `truncated: true`
3. query ชื่อตารางที่ไม่มีอยู่เพื่อดู SQL error
4. ทดสอบให้เครื่องมือรับ `DELETE FROM MYLIB.CUSTOMER` โดยต้องถูกปฏิเสธที่ Bridge ก่อนส่งไป IBM i

รุ่นนี้ผ่าน mocked tests 71 รายการและ syntax checks แล้ว ยังต้องทดสอบ query กับ AS400 จริงและ Copilot UI บน DEV

## ค้นหา job ที่จบแล้วใน QBATCH

`#ibmiFindEndedJobs` อ่าน QHST ผ่าน `QSYS2.HISTORY_LOG_INFO` จับคู่ `CPF1164` ตอนจบกับ `CPF1124` ตอนเริ่มของ job เดียวกัน และเลือกเฉพาะที่เริ่มใน subsystem `QBATCH` ไม่ได้อาศัย job ที่ยังค้างใน QBATCH และไม่ได้เรียก Control-M API

> ใช้ #ibmiFindEndedJobs หา ORDLOAD ที่จบใน QBATCH ตั้งแต่ 22:00 Montréal ล่าสุด สรุป qualified job name, เวลาเริ่ม/จบ และข้อความตอนจบ

> ใช้ #ibmiFindEndedJobs หา ORDLOAD ย้อนหลัง 8 ชั่วโมง

หากไม่ส่ง `hours` จะเริ่มจาก 22:00 Montréal ครั้งล่าสุด โดยคำนึงถึง daylight saving หากต้องการช่วงย้อนหลังให้ระบุ `hours` เป็นจำนวนเต็ม 1–168

เพิ่มค่าต่อไปนี้ใน User Settings เมื่อต้องการจำกัด user หรือ system clock ต่างจาก Montréal:

```json
{
  "ibmiAgentBridge.batchJobUsers": {
    "MY-IBM-I-DEV": ["BATCHUSR", "CTMUSR"]
  },
  "ibmiAgentBridge.batchJobSystemTimeZones": {
    "MY-IBM-I-DEV": "UTC"
  }
}
```

`UTC` เป็นเพียงตัวอย่าง ต้องใส่ IANA time zone ตาม system clock จริง หากไม่ตั้งค่าจะถือว่าเป็น `America/Toronto` เช่นเดียวกับ Montréal ส่วน `batchJobUsers` ที่ว่างหรือไม่ได้ตั้งจะค้นทุก user ที่มองเห็นใน QHST และ user ที่ระบุในคำขอจะใช้จำกัดเพิ่มจากรายการที่ตั้งไว้

คืนสูงสุด 50 job runs โดยเรียงล่าสุดก่อน พร้อม qualified job name, เวลาเริ่ม/จบ และ end message เมื่อผลถูกจำกัดให้เจาะ jobName, user หรือ hours ให้แคบลง ตัวค้นอ่านข้อความเริ่มย้อนหลังไปอีก 24 ชั่วโมงก่อนหน้าช่วงเวลาจบ หาก start/end message ถูกปิด ไม่อยู่ใน retention หรือ start อยู่นอกช่วงที่ค้น อาจไม่พบ job นั้น

`CPF1164` เป็นข้อความตอนจบ ไม่ใช่ root cause ของทุก incident รุ่นนี้ยังไม่ได้ดึง detailed QPJOBLOG หรือ FTP spool อัตโนมัติ End code จะอ่านได้เมื่อมีรูปแบบข้อความภาษาอังกฤษที่รองรับ หากต้องวิเคราะห์สาเหตุต้องนำ job identity ไปดึง log เพิ่ม

## แก้ปัญหา SQL และ ended jobs

| อาการ | สิ่งที่ควรตรวจ |
|---|---|
| ไม่เห็น ibmiRunSql หรือ ibmiFindEndedJobs | ติดตั้ง 0.3.5, Reload Window และเปิด tool ใน Agent Tool Picker |
| SQL แจ้งไม่มี connection | Connect Code for IBM i ก่อน และตรวจว่าเลือกเครื่องที่ต้องการ |
| Table/column not found | ตรวจ SQL name, library/schema จริง และ QSYS2.SYSCOLUMNS ตามสิทธิ์ |
| ไม่มี SQL runner หรือ SQL service error | ดู Output ของ Code for IBM i, SQL setup, IBM i service ที่ระบบรองรับ และสิทธิ์ profile |
| Query ถูกปฏิเสธก่อนรัน | ส่ง SELECT เดียว ตรวจคำสั่งต้องห้ามและอักขระใน quoted content |
| truncated เป็น true | ลดขอบเขต WHERE, ลดคอลัมน์/ขนาดข้อมูล หรือเพิ่ม maxRows ไม่เกิน 1,000 อย่าสรุปว่าเป็นผลครบทั้งหมด |
| ไม่พบ ended job | ตรวจ QHST retention, CPF1124/CPF1164, subsystem ที่เริ่ม, user filter และ time zone ไม่ควรสรุปว่า job ไม่เคยรัน |

## Source และการตรวจสอบก่อน package

เปิดโฟลเดอร์ `bridge` และใช้ Node.js LTS เพื่อทดสอบ

```sh
npm test
npm run check
npx @vscode/vsce@4.1.0 package --no-dependencies
```

Test ใช้ Node built-in test runner ไม่มี runtime npm dependencies ส่วนคำสั่ง package ต้องเข้าถึง npm ได้ ไฟล์สำคัญคือ `extension.js`, `source-search.js`, `job-search.js`, `sql-query.js` `command.js`, `member-write.js` และไฟล์ทดสอบทั้งสามใน `test/`


## สร้างหรือแก้ source แล้วบันทึกอัตโนมัติ (0.3.5)

ใช้ **`#ibmiUpdateMember` ตัวเดียว** โดยเลือก `mode` เป็น `update` หรือ `create` ไม่ต้องเปิด source tab ไม่ต้องกด Apply และไม่ต้องกด Ctrl+S เอง ส่วนการอนุมัติใช้ tool ของ Copilot อาจยังขึ้นตามการตั้งค่าของ VS Code ได้ วิธีเสนอ diff และ Apply Reviewed Patch แบบเดิมยังใช้แยกต่างหากได้

ใช้ `allowedWriteConnection` และ `allowedWriteLibraries` ชุดเดิมเพื่อระบุ DEV ที่อนุญาต connection ต้องไม่เป็น read-only, workspace ต้อง trusted และ path ต้องไม่ถูกป้องกันใน Code for IBM i **ปิด editor ของ member เป้าหมายก่อนใช้ direct write แม้จะไม่มี unsaved edits** เพื่อป้องกัน buffer เก่าทับ source ที่อัปโหลด หากมี unsaved edits ให้ผู้ใช้ตัดสินใจ Save หรือ Discard เอง agent ต้องไม่ทิ้งงานนั้นเพื่อให้เรียก tool ผ่าน

Direct write ไม่บังคับปิด Auto Save ส่วน workflow เสนอ diff แบบเดิมยังต้องปิดตามข้อกำหนดเดิม

### แก้ member ที่มีอยู่

1. เรียก `#ibmiReadMember` เพื่ออ่าน source ที่บันทึกแล้ว และรับ snapshotId
2. เรียก `#ibmiUpdateMember` ด้วย `mode: "update"`, snapshotId เดิม และรายการข้อความที่ต้องเปลี่ยน
3. ตรวจผล `success: true`, `status: "updated-and-saved"` และ `readbackVerified: true`

```json
{
  "mode": "update",
  "snapshotId": "<snapshotId จริงจาก ibmiReadMember>",
  "changes": [
    { "oldText": "ข้อความเดิมที่ตรง source จริง", "newText": "ข้อความใหม่" }
  ]
}
```

> ใช้ #ibmiReadMember อ่าน DEVLIB/QRPGLESRC/ORD001 แล้วใช้ #ibmiUpdateMember โหมด update แก้ตามเงื่อนไขที่ระบุและบันทึกเลย รายงาน member ที่บันทึกกับ backupUri ยังไม่ต้อง compile

Snapshot มีอายุ 30 นาที เก็บล่าสุดไม่เกิน 20 รายการ และหายเมื่อ reload extension ต้องอ่านใหม่ก่อนแก้รอบถัดไป ใช้ snapshot จาก `ibmiReadMember` เท่านั้น ไม่ใช่จาก `ibmiReadActive` ที่เป็นของ workflow diff รองรับ replacement 1–20 รายการ โดยข้อความเดิมต้องตรงที่เดียวและไม่ทับซ้อนกัน

Bridge อ่าน source ซ้ำก่อนเขียนและหลังเตรียม backup ถ้าเปลี่ยนจาก snapshot จะหยุด นี่เป็นการตรวจแบบ optimistic ไม่ใช่ member lock บน host จึงยังมีช่องว่างระหว่างการอ่านครั้งสุดท้ายกับการเขียน ต้องประสานผู้ที่แก้ member เดียวกันระหว่างใช้งาน

### สร้าง source member ใหม่

ใช้ `mode: "create"` พร้อม library, sourceFile, member, sourceType และ source เต็ม **library และ source physical file ต้องมีอยู่ก่อน** Bridge เรียก ADDPFM แล้วอัปโหลดโค้ด หากชื่อ member มีอยู่แล้วจะหยุด ไม่ใช้โหมด create ทับของเดิม และ ADDPFM จะปฏิเสธกรณีมี session อื่นสร้างชื่อเดียวกันระหว่างทางด้วย

```json
{
  "mode": "create",
  "library": "DEVLIB",
  "sourceFile": "QRPGLESRC",
  "member": "AITEST01",
  "sourceType": "RPGLE",
  "source": "**free\ndsply 'AI test';\n*inlr = *on;\n"
}
```

> ใช้ #ibmiUpdateMember โหมด create สร้าง DEVLIB/QRPGLESRC/AITEST01 ชนิด RPGLE พร้อม source ตามที่ขอและบันทึก ห้ามเขียนทับ member ที่มีอยู่ และยังไม่ต้อง compile

โหมดนี้สร้างเฉพาะ source member ไม่สร้าง library, source physical file, IFS file หรือ program object ที่ compile แล้ว profile ต้องมีสิทธิ์ ADDPFM และเขียน source ได้ ชื่อ object/source type ยาวไม่เกิน 10 ตัวอักษร source ไม่เกิน 100,000 ตัวอักษร และต้องรักษาคอลัมน์ fixed-format ให้ถูกต้อง

### Backup และผลการบันทึก

ก่อนเปลี่ยนแปลงบน IBM i จะเขียน JSON ลง persistent global storage ของ extension host ใน `member-backups/<operationId>.json` โหมด update เก็บทั้ง source เดิมและ source ที่ตั้งใจเขียน ส่วน create เก็บ source ที่ตั้งใจเขียนและ original เป็น null คืนตำแหน่งใน `backupUri` Backup จะอยู่ข้ามการ reload และไม่มีการลบอัตโนมัติ หาก backup ไม่สำเร็จจะไม่เริ่มเปลี่ยนแปลงบน IBM i

การอัปโหลดผ่าน content API อาจรีเซ็ต source record dates และไม่ได้เก็บ sequence/date metadata เดิม Backup เก็บข้อความ source ไม่ได้สำรอง metadata เหล่านี้

หลัง upload จะอ่าน source กลับมาเทียบ โดยยอมรับความต่างของ CRLF/LF และ newline ปิดท้ายหนึ่งตัว แต่ไม่ตัดช่องว่างใน source นี่เป็นเพียงการเช็กว่าบันทึกได้ตรง ไม่ได้ compile ตรวจ syntax/semantic รันโปรแกรม หรือ validate business behavior ผลสำเร็จระบุ `compiled: false` และ `functionalValidation: "not-run"` เสมอ

หากเริ่มสร้างหรือ upload แล้วแต่ยืนยันผลไม่ได้ จะคืน `success: false`, `status: "requires-inspection"` พร้อม flags ว่าถึงขั้นตอนไหนและ backupUri ต้องตรวจ member จริงก่อน retry ห้ามให้ agent retry หรือ restore backup อัตโนมัติ เพราะอาจทับงานอื่น ไม่มี rollback หรือ delete member อัตโนมัติ การสร้างแล้ว upload ไม่สำเร็จอาจเหลือ member ว่างหรือข้อมูลบางส่วน เมื่อเริ่มเปลี่ยนแปลงแล้ว การ cancel ไม่รับประกันว่าจะหยุดฝั่ง IBM i และ tool จะพยายามอ่านกลับเพื่อรายงานผล

### ทดสอบบน DEV

สร้าง member ทดสอบที่ทิ้งได้ อ่านด้วย ibmiReadMember แล้วลองเปลี่ยน comment และอ่านกลับอีกครั้ง จากนั้นลอง create ชื่อเดิมซ้ำซึ่งต้องถูกปฏิเสธ ทดสอบแก้ source จากอีก session แล้วลองใช้ snapshot เก่า ซึ่งต้องถูกปฏิเสธด้วย รุ่นนี้ผ่าน mocked tests 71 รายการและ syntax checks แต่ยังต้องตรวจการเขียนจริงบน DEV รวมถึง CCSID และความยาว record
