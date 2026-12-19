'use strict';

const { objectName } = require('./source-search');

function jobName(value, label) {
  const name = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!objectName.test(name)) throw new Error(`Enter a valid IBM i ${label}.`);
  return name;
}

const montrealZone = 'America/Toronto'; // Montréal follows Eastern time.

function clockParts(date, timeZone) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  return Object.fromEntries(format.formatToParts(date)
    .filter(part => part.type !== 'literal')
    .map(part => [part.type, part.value]));
}

function nightWindow(now, systemTimeZone) {
  const local = clockParts(now, montrealZone);
  const wallTime = Date.UTC(
    Number(local.year), Number(local.month) - 1,
    Number(local.day) - (Number(local.hour) < 22 ? 1 : 0), 22
  );
  // Get the offset at the cutoff, rather than the offset at search time.
  const probe = new Date(wallTime + 5 * 3600000);
  const atProbe = clockParts(probe, montrealZone);
  const probeWallTime = Date.UTC(
    Number(atProbe.year), Number(atProbe.month) - 1, Number(atProbe.day),
    Number(atProbe.hour), Number(atProbe.minute), Number(atProbe.second)
  );
  const cutoff = new Date(wallTime + (probe.getTime() - probeWallTime));

  let ibmi;
  try {
    ibmi = clockParts(cutoff, systemTimeZone);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new Error('Set batchJobSystemTimeZones to a valid IANA time zone for this connection.');
  }
  return {
    sinceUtc: cutoff.toISOString(),
    sinceSystemTime: `${ibmi.year}-${ibmi.month}-${ibmi.day} ${ibmi.hour}:${ibmi.minute}:${ibmi.second}`,
    cutoffTimeZone: montrealZone,
    systemTimeZone
  };
}

async function findEndedJobs(connection, configuredUsers, input, configuredZones = {}, now = new Date()) {
  const connectionName = connection.getConfig().name;
  const users = Object.hasOwn(configuredUsers, connectionName) ? configuredUsers[connectionName] : [];
  if (!Array.isArray(users)) throw new Error('Set batchJobUsers for this connection to an array of user profiles.');
  const allowedUsers = [...new Set(users.map(user => jobName(user, 'batch user profile')))];
  const requestedUser = input.user === undefined ? undefined : jobName(input.user, 'job user');
  if (requestedUser && allowedUsers.length && !allowedUsers.includes(requestedUser)) {
    throw new Error('The requested job user is outside batchJobUsers for this connection.');
  }
  const jobUsers = requestedUser ? [requestedUser] : allowedUsers;
  const name = input.jobName === undefined ? undefined : jobName(input.jobName, 'job name');
  const hours = input.hours;
  if (hours !== undefined && (!Number.isInteger(hours) || hours < 1 || hours > 168)) {
    throw new Error('hours must be an integer from 1 to 168.');
  }

  const systemTimeZone = Object.hasOwn(configuredZones, connectionName)
    ? configuredZones[connectionName] : montrealZone;
  if (hours === undefined && (typeof systemTimeZone !== 'string' || !systemTimeZone.trim())) {
    throw new Error('Set batchJobSystemTimeZones to a valid IANA time zone for this connection.');
  }
  const window = hours === undefined ? nightWindow(now, systemTimeZone) : null;
  const startTime = window
    ? `TIMESTAMP('${window.sinceSystemTime}')`
    : `CURRENT_TIMESTAMP - ${hours} HOURS`;
  const limit = 50;
  const extraStartHours = 24;
  const userFilter = jobUsers.length
    ? `AND REGEXP_SUBSTR(FROM_JOB, '[^/]+', 1, 2) IN (${jobUsers.map(user => `'${user}'`).join(', ')})`
    : '';
  const nameFilter = name ? `AND REGEXP_SUBSTR(FROM_JOB, '[^/]+', 1, 3) = '${name}'` : '';
  const sql = `
    WITH events AS (
      SELECT FROM_JOB, ORDINAL_POSITION, MESSAGE_TIMESTAMP, MESSAGE_ID, MESSAGE_TEXT,
             CASE WHEN MESSAGE_ID = 'CPF1124'
                  THEN TRIM(SUBSTR(MESSAGE_TOKENS, 59, 10)) END AS SUBSYSTEM_NAME
      FROM TABLE(QSYS2.HISTORY_LOG_INFO(
        START_TIME => (${startTime}) - ${extraStartHours} HOURS,
        END_TIME => CURRENT_TIMESTAMP))
      WHERE MESSAGE_ID IN ('CPF1124', 'CPF1164') AND FROM_JOB IS NOT NULL
        ${userFilter}
        ${nameFilter}
    ), paired AS (
      SELECT events.*,
             LAG(SUBSYSTEM_NAME) OVER (PARTITION BY FROM_JOB ORDER BY ORDINAL_POSITION) AS START_SUBSYSTEM,
             LAG(MESSAGE_TIMESTAMP) OVER (PARTITION BY FROM_JOB ORDER BY ORDINAL_POSITION) AS STARTED_AT
      FROM events
    )
    SELECT FROM_JOB AS QUALIFIED_JOB, CAST(STARTED_AT AS VARCHAR(32)) AS STARTED_AT,
           CAST(MESSAGE_TIMESTAMP AS VARCHAR(32)) AS ENDED_AT, MESSAGE_TEXT
    FROM paired
    WHERE MESSAGE_ID = 'CPF1164' AND START_SUBSYSTEM = 'QBATCH'
      AND MESSAGE_TIMESTAMP >= ${startTime}
    ORDER BY MESSAGE_TIMESTAMP DESC, ORDINAL_POSITION DESC
    FETCH FIRST ${limit + 1} ROWS ONLY
  `;
  const rows = typeof connection.runSQL === 'function'
    ? await connection.runSQL(sql)
    : await connection.getContent().runSQL(sql);
  if (!Array.isArray(rows)) throw new Error('IBM i did not return a history log result set.');

  const jobs = rows.slice(0, limit).map(row => {
    const qualifiedJobName = String(row.QUALIFIED_JOB).trim();
    const message = String(row.MESSAGE_TEXT ?? '');
    const code = /\bend code\s+(\d{1,2})\b/i.exec(message)?.[1];
    return {
      qualifiedJobName, user: qualifiedJobName.split('/')[1],
      startedAt: row.STARTED_AT, endedAt: row.ENDED_AT,
      messageId: 'CPF1164', endCode: code === undefined ? null : Number(code), message
    };
  });
  return {
    connection: connectionName, subsystem: 'QBATCH', hours: hours ?? null, window, jobName: name ?? null,
    jobUsers, jobs, truncated: rows.length > limit,
    timestampBasis: 'IBM i system local time',
    note: 'QHST only. QBATCH is the subsystem from CPF1124. Results require both start and end messages. The start search includes 24 hours before the end window. An empty user list means no job-user filter. An end code may be unavailable in localized messages.'
  };
}

module.exports = { findEndedJobs };
