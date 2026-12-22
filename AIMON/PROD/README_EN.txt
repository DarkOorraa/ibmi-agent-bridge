Upgrade from 0.8.2: move SQL members to AIMONLIB/QTEMPSRC. Preserve local settings and change only SRCFILE in AIMON02, then rebuild that CL. Skip INSTALL and CONFIG. No procedure change.

0.8.3 | SQL source <= 80 columns. Not tested on IBM i.
ติดตั้งค้าง ห้าม INSTALL ซ้ำ ดู RETRY/REPAIR.txt ก่อน / Partial install: see RETRY/REPAIR.txt first.
AIMON 0.8.3 | Public template, not compiled on IBM i.
PROD  AIMON01 CLLE (Control-M) | AIMON02 CLLE (Setup) | AIMON03 SQL (Monitor)
From 0.7 back up and compile AIMON02 instead of the old setup CL. Skip INSTALL.

Control-M runs exactly one command, with no parameters:
CALL PGM(AIMONLIB/AIMON01)
Schedule serially using local site settings. Allow time for retries.
Prevent overlapping instances. Alert on failure and keep subsequent runs.
Verify system local time matches QHST. No timezone conversion.
Before building, edit DEMOSBS and lookback in AIMON01 and AIMON02,
and DEMOOUTQ and DEMO TAG in AIMON02.
END_MIN and SEND_MIN are exclusive local minutes from midnight.
Example 360 and 400 mean 06:00 and 06:40. Keep site settings private.
One-minute lag. No SLA guarantee.

Fresh setup: dedicated AIMONLIB per partition, source files QCLLESRC (112)
and QTEMPSRC (240). Import each .txt as its base member and type CLLE or SQL.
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
