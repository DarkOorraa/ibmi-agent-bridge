AIMON PROD 0.8.4 | Upgrade from 0.8.3
Stage first. Stop the old loop and Control-M. Back up AIMON01/03 and authorities.
Install Bridge 0.3.5 first. DEV 0.8.3 stays in place.
Replace AIMONLIB throughout and DEMOSBS with the monitored job subsystem.
Preserve local settings. Never rerun INSTALL or CONFIG on an existing system.
Import UPG084.sql.txt as QTEMPSRC(UPG084) SQL and AIMON01.clle.txt as QCLLESRC(AIMON01).
Create AIMONLOCK once and authorize the runtime profile. Check the SQL listing and grants.

CRTDTAARA DTAARA(AIMONLIB/AIMONLOCK) TYPE(*CHAR) LEN(1) AUT(*EXCLUDE)
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG084) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
CRTBNDCL PGM(AIMONLIB/AIMON01) SRCFILE(AIMONLIB/QCLLESRC) SRCMBR(AIMON01) USRPRF(*USER) REPLACE(*YES)
CALL PGM(AIMONLIB/AIMON01)

Check MONJOB and MONTX ST, TRIES, DUE and DETAIL. New eligible items can transfer in the same cycle.
Optional test only. Compile AIMONLP in QCLLESRC and submit once. It calls AIMON01 up to 60 times,
waits 60 seconds after each cycle and aborts after three consecutive errors. Inspect the job log.
Never run the loop with Control-M. Production scheduler calls AIMON01 once per cycle.
For rollback stop workers and restore the old AIMON01 and AIMON03 procedure from backup.
Fresh setups also need AIMONLOCK. Follow the fresh instructions below and skip UPG084.

0.8.4 | SQL source <= 80 columns. Not tested on IBM i.
ติดตั้งค้าง ห้าม INSTALL ซ้ำ ดู RETRY/REPAIR.txt ก่อน / Partial install: see RETRY/REPAIR.txt first.
AIMON 0.8.4 | Public template, not compiled on IBM i.
PROD  AIMON01 CLLE (Control-M) | AIMON02 CLLE (Setup) | AIMON03 SQL (Monitor)
From 0.7 back up and compile AIMON02 instead of the old setup CL. Skip INSTALL.

Control-M runs exactly one command, with no parameters:
CALL PGM(AIMONLIB/AIMON01)
Schedule serially using local site settings. Allow time for retries.
Prevent overlapping instances. Alert on failure and keep subsequent runs.
Verify system local time matches QHST. Scan cutoffs use local time. Timing metadata uses the current UTC offset.
Before building, edit DEMOSBS and lookback in AIMON01 and AIMON02,
and DEMOOUTQ and DEMO TAG in AIMON02.
END_MIN and SEND_MIN are exclusive local minutes from midnight.
Example 360 and 400 mean 06:00 and 06:40. Keep site settings private.
One-minute lag. No SLA guarantee.

Fresh setup: dedicated AIMONLIB per partition, source files QCLLESRC (112)
and QTEMPSRC (240). Import AIMON01/02 as CLLE and AIMON03 as SQL.
Compile AIMON01 and AIMON02 using CRTBNDCL USRPRF(*USER) AUT(*EXCLUDE).
AIMON02 is for manual administration only. Never put it on the cyclic schedule.
Load AIMON03 into QTEMPSRC before INSTALL. See README_TH.txt for commands.
CALL PGM(AIMONLIB/AIMON02) PARM('INSTALL' '*NONE')
CALL PGM(AIMONLIB/AIMON02) PARM('CONFIG' '*NONE')
CONFIG resets DDM and SFTP off. Test AIMON01 and inspect MONJOB and MONTX.
Initial history lookup reads an extra day for matching starts. English CPF1164.
For installed 0.6 only, stop scheduling and back up. Run only the AIMON03
suffix from ALTER TABLE adding DDMLIB through END once instead of full INSTALL.
Replace old parameterized CL after backup. Move admin callers to AIMON02.
Do not overwrite a 0.5 SQL program. Never reset member identities.

Install the separate DEV package before enabling transfers.
Check existing QDDMFPRD with DSPDDMF for approved DEV system and correct
remote file, secure DDM, CCSID, width, member commands and spool rights.
DDMON checks file existence only. Set MYOUTQLIB to the approved output queue library.
Optional SFTP: first use FTPCHECK with a qualified job, read QTEMP/AIMFTP
in that same job. MYOUTQLIB is the DEMOOUTQ library, not the DDM library.
CALL PGM(AIMONLIB/AIMON02) PARM('SFTPON' 'MYOUTQLIB')
CALL PGM(AIMONLIB/AIMON02) PARM('DDMON' 'AIMONLIB')
Next scheduled runs transfer eligible logs. No automatic full backlog replay.
CALL PGM(AIMONLIB/AIMON02) PARM('DDMOFF' '*NONE')
This stops later transfers, not work in progress. Check MONTX and MONJOB.

Bridge 0.3.5 accepts READY nnnnnn/USER/JOB followed by EC=nn or a 15-digit timing field.
Timing uses 9 digits for seconds since 2020 UTC and two 3-digit offsets from job end
to scan start and spool copy, in seconds. 999 means unavailable. Retry omits the scan offset.
The time-zone offset at scan time is used. Check clocks and DST boundaries before using SLA figures.
