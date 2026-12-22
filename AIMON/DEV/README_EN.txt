From 0.8.2 pause workers, back up view and test PREVIEW.txt. If readable, import MONQFIX.sql.txt to AIMONLIB/QTEMPSRC(MONQFIX) and run below once. Skip INSTALL. Move AIMON05 to QTEMPSRC and rebuild AIMON04 for future installs. Verify permissions and actual DDS field name.
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(MONQFIX) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
SELECT MBR, INCIDENT, JOBINFO, LINES FROM AIMONLIB.MONQUEUE;


0.8.3 | SQL source <= 80 columns. Not tested on IBM i.
AIMON 0.8.3 | Public template, not compiled on IBM i.
DEV   AIMON04 CLLE (Queue) | AIMON05 SQL (Claim / Renew / Done)
Upgrade from 0.7: stop workers, back up and compile AIMON04.
Run only the CREATE OR REPLACE PROCEDURE AIMONLIB.AIMON05 section through EOF on DEV.
Review grants and update allowedCallPrograms to AIMONLIB/AIMON04. Skip INSTALL and CONFIG.

Fresh DEV only. Create missing objects and load AIMON04 as CLLE into QCLLESRC and AIMON05 as SQL into QTEMPSRC.
CRTLIB LIB(AIMONLIB) AUT(*EXCLUDE)
CRTSRCPF FILE(AIMONLIB/QCLLESRC) RCDLEN(112)
CRTSRCPF FILE(AIMONLIB/QTEMPSRC) RCDLEN(240)
CRTPF FILE(AIMONLIB/QDDMFPRD) RCDLEN(500) MAXMBRS(*NOMAX) AUT(*EXCLUDE)
CRTBNDCL PGM(AIMONLIB/AIMON04) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON04) USRPRF(*USER) AUT(*EXCLUDE)
CALL PGM(AIMONLIB/AIMON04) PARM('INSTALL' '*NONE' '*NONE')
Restrict installer rights. Use DEV/AGENT.txt. Never publish unmasked logs.
