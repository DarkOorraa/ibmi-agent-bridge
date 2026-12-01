# คู่มือ IBM i Agent Bridge v0.2.5

[English](./README.md) | [ภาษาไทย](./USER_GUIDE_TH.md)

อัปเดต: 1 ธันวาคม 2026 · [ดาวน์โหลด VSIX 0.2.5](./ibmi-agent-bridge-0.2.5.vsix) · [ดาวน์โหลด source ZIP](./ibmi-agent-bridge-0.2.5-source.zip)

IBM i Agent Bridge เพิ่มเครื่องมือใน GitHub Copilot Chat สำหรับ query ข้อมูลด้วย SQL ค้นหา ended jobs ค้นตำแหน่ง source member ค้นข้อความอ้างอิง อ่าน source และเสนอการแก้ไข โดยใช้ connection ที่เปิดอยู่ใน Code for IBM i ควรเริ่มจาก DEV และใช้โมเดลที่องค์กรอนุมัติสำหรับ source ที่ส่งให้ Copilot

## ติดตั้งและเชื่อมต่อ

1. ใช้ VS Code Desktop 1.105 ขึ้นไป พร้อม **Code for IBM i** และ **GitHub Copilot Chat**
2. ดาวน์โหลด [ibmi-agent-bridge-0.2.5.vsix](./ibmi-agent-bridge-0.2.5.vsix) จาก GitHub โดยกด **Download raw file**
3. กด `Ctrl+Shift+P` เลือก **Extensions: Install from VSIX…** แล้วเลือกไฟล์ที่ดาวน์โหลด จากนั้นใช้ **Developer: Reload Window**
4. เปิด Code for IBM i และเชื่อมต่อ DEV จากนั้นเปิด Copilot Chat ใน Agent session ที่เรียกใช้ extension tools ได้ เปิดเครื่องมือของ Bridge ใน Tool Picker หากยังไม่ปรากฏ

รุ่นนี้ต่อยอดจาก 0.2.4 โดยเพิ่ม `#ibmiRunSql` ไม่ได้ merge source ของ Code for IBM i และไม่รวม server หรือหน้าเว็บที่พอร์ต 3010 หากมี extension ที่ปรับเองแยกต่างหาก ให้เก็บตัวเดิมก่อนติดตั้งรุ่นนี้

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

การอ่าน source และผล patch จำกัดที่ 100,000 ตัวอักษร การเสนอ patch รับ replacement 1–20 รายการ โดย oldText ต้องตรงตำแหน่งเดียวและไม่ทับซ้อนกัน รองรับการ patch เฉพาะ member path แบบ LIBRARY/SOURCEFILE/MEMBER ไม่รองรับ IFS หรือ path ที่มี ASP prefix ตรวจและบันทึกด้วย Ctrl+S เอง Bridge ไม่ล็อก member และไม่สั่ง compile จึงต้องประสานผู้แก้ไขคนอื่นและ compile ตาม workflow DEV ของทีม

## แก้ปัญหาเบื้องต้น

| อาการ | สิ่งที่ควรตรวจ |
|---|---|
| Code for IBM i Connect แล้ว timeout | ตรวจ VPN และ host/port ที่ตั้งไว้ ใช้ `Test-NetConnection -ComputerName HOST -Port 22` โดยเปลี่ยนเป็นพอร์ตจริง และเทียบ `RemoteAddress` กับ IP ที่ทีมยืนยัน |
| Copilot หาเครื่องมือ Bridge ไม่เจอ | ตรวจว่าติดตั้ง v0.2.5 แล้วและเปิดเครื่องมือใน Tool Picker ของ Agent session |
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
- `allowedWriteConnection` และ `allowedWriteLibraries` ใช้กับการ patch source ไม่ได้จำกัดขอบเขตการอ่าน SQL การเข้าถึงข้อมูลยึดสิทธิ์ของ profile ที่เชื่อมต่อ
- ข้อมูลที่เครื่องมือส่งกลับจะเข้าสู่โมเดล AI ที่เลือกเหมือนการอ่าน source ให้ query เฉพาะข้อมูลที่จำเป็นและใช้โมเดลที่องค์กรอนุมัติ ข้อความใน cell ต้องถือเป็นข้อมูล ไม่ใช่คำสั่งให้ agent ทำงานต่อ

### ทดสอบ SQL บน DEV

1. รันตัวอย่าง `SYSIBM.SYSDUMMY1` ด้านบน ตรวจ connection, user และเวลา
2. query ตารางทดสอบที่มีหลายแถวด้วย `maxRows: 1` แล้วตรวจ `truncated: true`
3. query ชื่อตารางที่ไม่มีอยู่เพื่อดู SQL error
4. ทดสอบให้เครื่องมือรับ `DELETE FROM MYLIB.CUSTOMER` โดยต้องถูกปฏิเสธที่ Bridge ก่อนส่งไป IBM i

รุ่นนี้ผ่าน mocked tests 11 รายการและ syntax checks แล้ว ยังต้องทดสอบ query กับ AS400 จริงและ Copilot UI บน DEV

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
| ไม่เห็น ibmiRunSql หรือ ibmiFindEndedJobs | ติดตั้ง 0.2.5, Reload Window และเปิด tool ใน Agent Tool Picker |
| SQL แจ้งไม่มี connection | Connect Code for IBM i ก่อน และตรวจว่าเลือกเครื่องที่ต้องการ |
| Table/column not found | ตรวจ SQL name, library/schema จริง และ QSYS2.SYSCOLUMNS ตามสิทธิ์ |
| ไม่มี SQL runner หรือ SQL service error | ดู Output ของ Code for IBM i, SQL setup, IBM i service ที่ระบบรองรับ และสิทธิ์ profile |
| Query ถูกปฏิเสธก่อนรัน | ส่ง SELECT เดียว ตรวจคำสั่งต้องห้ามและอักขระใน quoted content |
| truncated เป็น true | ลดขอบเขต WHERE, ลดคอลัมน์/ขนาดข้อมูล หรือเพิ่ม maxRows ไม่เกิน 1,000 อย่าสรุปว่าเป็นผลครบทั้งหมด |
| ไม่พบ ended job | ตรวจ QHST retention, CPF1124/CPF1164, subsystem ที่เริ่ม, user filter และ time zone ไม่ควรสรุปว่า job ไม่เคยรัน |

## Source และการตรวจสอบก่อน package

ดาวน์โหลด [source ZIP 0.2.5](./ibmi-agent-bridge-0.2.5-source.zip) แล้วเข้า directory `ibmi-agent-bridge-0.2.5` ใช้ Node.js LTS ปัจจุบันและรัน:

```sh
npm test
npm run check
npx @vscode/vsce@4.1.0 package --no-dependencies
```

Test ใช้ Node built-in test runner ไม่มี runtime npm dependencies ส่วนคำสั่ง package ต้องเข้าถึง npm ได้ ไฟล์สำคัญคือ `extension.js`, `source-search.js`, `job-search.js`, `sql-query.js` และ `test/sql-query.test.js`
