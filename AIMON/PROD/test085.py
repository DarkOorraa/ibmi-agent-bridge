"""Offline checks. Run from the archive root or AIMON/PROD. No IBM i calls."""
from pathlib import Path
import sqlite3
p=Path(__file__).resolve().parent
d=p/'PROD' if (p/'PROD').is_dir() else p
up=(d/'UPG085.sql.txt').read_text()
sql=(p/'RETRY/AIM03FIX.sql.txt').read_text()
assert (d/'AIMON03.sql.txt').read_text().endswith(up) and up.endswith(sql)
assert max(map(len,up.splitlines()))<=80
assert all(x not in sql for x in ['CUTOFF','END_MIN','SEND_MIN','DELETE FROM','D0'])
assert 'IF PREVHI IS NOT NULL AND PREVHI<LO THEN SET LO=PREVHI' in sql
assert "IF RUNFLAG='N' THEN RETURN" in sql
assert "T.ST IN ('WAIT','RETRY')" in sql and 'B.ENDTIME>=D0' not in sql
assert 'SET HI=ATIME - 60 SECONDS' in sql
db=sqlite3.connect(':memory:')
db.executescript("""
CREATE TABLE MONEVENT(QJOB,TS,MID,SBS,EC);
CREATE TABLE MONJOB(QJOB,ENDTIME,ENDCODE,STATUS,STARTED);
INSERT INTO MONEVENT VALUES
 ('A','25 22:00','CPF1124','BATCH',NULL),
 ('A','25 22:16','CPF1164',NULL,20),
 ('B','25 23:55','CPF1124','BATCH',NULL),
 ('B','26 00:01','CPF1164',NULL,20),
 ('C','25 23:55','CPF1124','BATCH',NULL),
 ('C','26 00:01','CPF1164',NULL,0),
 ('D','25 23:55','CPF1124','OTHER',NULL),
 ('D','26 00:01','CPF1164',NULL,20);
""")
stmt=sql[sql.index('INSERT INTO AIMONLIB.MONJOB'):].split(';')[0]
stmt=stmt.replace('AIMONLIB.','').replace('>=LO','>=:lo').replace('<=HI','<=:hi').replace('=P_SBS','=:sbs')
for hi,n in [('25 22:15',0),('25 22:16',1),('26 00:01',2),('26 00:02',2)]:
 db.execute(stmt,dict(lo='25 08:29',hi=hi,sbs='BATCH'))
 assert db.execute('SELECT QJOB FROM MONJOB ORDER BY QJOB').fetchall()==[('A',),('B',)][:n]
print('PASS: source consistency, guard checks, incident selection and replay')
