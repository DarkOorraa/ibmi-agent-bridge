AIMON PROD 0.8.5 Phase 1 | Upgrade only from 0.8.4
No Bridge or DEV change. Offline tests only. Validate in a staging library first.
Stop Control-M and AIMONLP. Back up schema, data, local procedure, settings and grants.
Check LASTHI, available QHST, old NEW jobs, WAIT/RETRY spools and DDM destination.
First send can replay a large backlog and trigger emails. No automatic cleanup.
Replace AIMONLIB everywhere. Import PROD/UPG085.sql.txt as QTEMPSRC(UPG085) SQL.
Run syntax check then run once. Review listing and permissions after each step.
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG085) PROCESS(*SYN) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)
RUNSQLSTM SRCFILE(AIMONLIB/QTEMPSRC) SRCMBR(UPG085) PROCESS(*RUN) COMMIT(*NONE) NAMING(*SQL) MARGINS(80) OUTPUT(*PRINT) SECLVLTXT(*YES)

SELECT ENABLED,LASTRUN,LASTOK,LASTHI,LASTERR,DDMLIB FROM AIMONLIB.MONCFG WHERE ID=1;
No INSTALL or CONFIG on upgrade. Partial DDL persists. Use RETRY/CHECK.sql.txt,
apply only missing columns then RETRY/AIM03FIX.sql.txt (procedure only).
Default N pauses scans and transfers. Enable with scheduler stopped, commit before calling.
UPDATE AIMONLIB.MONCFG SET ENABLED='Y' WHERE ID=1;
CALL AIMONLIB.AIMON03('DEMOSBS',20,'N');
Replace DEMOSBS with actual subsystem. Scan-only writes events, jobs and LASTHI.
Inspect MONJOB and MONTX before one AIMON01 send. Check DEV and email, then
schedule AIMON01 serially every 1-3 minutes around the clock. AIMONLP is a
60-cycle test only. Pause with ENABLED='N' for future cycles.
LASTRUN records entry even if paused. LASTOK records scan success, not delivery.
LASTERR clears on successful cycle. Check job logs for pre-call failures.
END_MIN/SEND_MIN ignored. CLOCKOK still required. RETENTION=0 reserved.
Backfill from LASTHI with overlap, one minute lag. No rewind if clock moves
back (75008). Inspect DST, monitor storage, and verify retained starts.
Rollback: stop workers, restore saved 0.8.4 procedure and grants, verify old
cutoffs and checkpoint before resuming. Leave added columns. No unsending mail.

Fresh install only: skip UPG085. Create lock after library creation and grant runtime access.
CRTDTAARA DTAARA(AIMONLIB/AIMONLOCK) TYPE(*CHAR) LEN(1) AUT(*EXCLUDE)
PROD  AIMON01 CLLE (Control-M) | AIMON02 CLLE (Setup) | AIMON03 SQL (Monitor)

Control-M runs exactly one command, with no parameters:
CALL PGM(AIMONLIB/AIMON01)
Schedule serially using local site settings. Allow time for retries.
Prevent overlapping instances. Alert on failure and keep subsequent runs.
Verify system local time matches QHST. Timing metadata uses the current UTC offset.
Before building, edit DEMOSBS and lookback in AIMON01 and AIMON02,
and DEMOOUTQ and DEMO TAG in AIMON02.
One-minute lag. No SLA guarantee.

Fresh setup: dedicated AIMONLIB per partition, source files QCLLESRC (112)
and QTEMPSRC (240). Import AIMON01/02 as CLLE and AIMON03 as SQL.
Compile AIMON01 and AIMON02 using CRTBNDCL USRPRF(*USER) AUT(*EXCLUDE).
AIMON02 is for manual administration only. Never put it on the cyclic schedule.
Load AIMON03 into QTEMPSRC before INSTALL. See README_TH.txt for commands.
CALL PGM(AIMONLIB/AIMON02) PARM('INSTALL' '*NONE')
CALL PGM(AIMONLIB/AIMON02) PARM('CONFIG' '*NONE')
CONFIG resets DDM and SFTP off. Enable as above. Test AIMON01 and inspect MONJOB and MONTX.
Initial history lookup reads an extra day for matching starts. English CPF1164.

Install the separate DEV package before enabling transfers.
Check existing QDDMFPRD with DSPDDMF for approved DEV system and correct
remote file, secure DDM, CCSID, width, member commands and spool rights.
DDMON checks file existence only. Set MYOUTQLIB to the approved output queue library.
Optional SFTP: first use FTPCHECK with a qualified job, read QTEMP/AIMFTP
in that same job. MYOUTQLIB is the DEMOOUTQ library, not the DDM library.
CALL PGM(AIMONLIB/AIMON02) PARM('SFTPON' 'MYOUTQLIB')
CALL PGM(AIMONLIB/AIMON02) PARM('DDMON' 'AIMONLIB')
Next scheduled runs transfer eligible logs. Review backlog first.
CALL PGM(AIMONLIB/AIMON02) PARM('DDMOFF' '*NONE')
This stops later transfers, not work in progress. Check MONTX and MONJOB.

Bridge 0.3.5 accepts READY nnnnnn/USER/JOB followed by EC=nn or a 15-digit timing field.
Timing uses 9 digits for seconds since 2020 UTC and two 3-digit offsets from job end
to scan start and spool copy, in seconds. 999 means unavailable. Retry omits the scan offset.
The time-zone offset at scan time is used. Check clocks and DST boundaries before using SLA figures.
