# IBM i Agent Bridge v0.3.5
 
[VSIX 0.3.5](./ibmi-agent-bridge-0.3.5.vsix) · [Source](./ibmi-agent-bridge-0.3.5-source.zip) · [Thai guide](./USER_GUIDE_TH.md) · AIMON [DEV 0.8.3](./AIMON-0.8.3-DEV.zip) / [PROD](./AIMON-0.8.5-PROD.zip)

**PROD 0.8.5** · [Upgrade from 0.8.4](./AIMON/PROD/README_EN.txt). Continuous scan and transfer across midnight. Starts disabled. Review backlog before enabling. Earlier 0.8.4 steps below are historical.

Replace AIMONLIB in the IBM i templates and DEVLIB in the optional [group mirror](./DEV/INSTALL.txt) with the appropriate library for each system. Review the setup notes in each archive before compiling.

## 0.3.5 and PROD 0.8.4

Read the [PROD upgrade guide](./AIMON/PROD/README_EN.txt). Keep DEV 0.8.3 and stop the old loop.
Optional ibmiAgentBridge.monitorAutoStart defaults to false. Enable it before one manual start to approve the workspace, DEV profile, settings, model and email choice. Stop disarms it. Use one window per queue. Model permission is checked before claiming work.
Schedule edits apply next cycle. Confirm recipient changes. Finish pending sends first. Old notifications never move to a new recipient scope. Mid-cycle changes can interrupt a claim. Inspect MONREAD and mail reservations.
Model failures back off for 1 to 5 minutes. Claims expire 5 minutes after last renewal. Three failures defer that incident for 30 minutes. Uncertain writes stop the worker for review.
Job User comes from the qualified job. Submitted by requires an explicit submitting job in the English excerpt. It may be a service account. Check distribution permissions.
Mail measures end to preparation. Show Monitor Log records IBM i command acceptance separately. Neither is delivery confirmation. The five-minute comparison is informational.

## Runbook

Set ibmiAgentBridge.runbookDirectory in User Settings to a trusted absolute local folder containing JOB.htm or JOB.html. Empty disables it. Run AIMON: Preview Runbook with a job name before monitoring. No claim or mail for preview. The four Word tables are read locally. COMPLETE indicates required selections and Level 1 content when applicable, not approval to rerun. Official text is saved locally and included in configured mail when it fits. Review recipients first. The monitor does not send document text to the model. Transfer-only rows without job metadata show PARSE_ERROR. No IBM i changes required.

## Auto Monitor bilingual mail

Replace placeholders in User Settings before starting. Test mode redirects each enabled language to the one test mailbox. Select Start with email. DONE is real even in test mode. With test mode off, one submission per address per language counts toward the hourly cap. An address on both lists receives both languages. Empty lists fall back to incidentEmailTo, clear it to disable fallback. When using lists or test mode, manual investigations save only. Thai uses HTML numeric entities, short ASCII subjects with TH, and abbreviated content if needed. Review the rendered mail on your system. With Thai selected, the model generates both versions in the same request. Evidence references are compared. IncludeEvidence controls the Evidence field only.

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

## Grouped Auto Monitor

Run one monitor per DEV queue. Keep AIMON04/05 and the existing permissions. Check up to 100 distinct pending incidents per minute in order, sequentially. Busy ticks are skipped. Each claim reads up to 12 members. Initial mail follows the first completed sample. A matching explicit signature reuses that sample, not an independent diagnosis. A later summary lists a limited number of incident IDs. No broad matching by end code. Supported patterns include SSH connect errors with host and port, explicit authentication failures with user, host and port, and selected record or program errors with location. Different causes can share symptoms. Verify before taking action.

Use ibmiAgentBridge settings incidentGroupingEnabled (true), incidentGroupingWindowMinutes (30), incidentMaxQueueBatch (100), incidentMaxSampleJobs (3 displayed IDs), incidentUpdateEmailMinutes (5), incidentAutoCloseMinutes (30 to QUIET, no recovery claim), incidentEmailMaxPerHour (20 individual submissions). Updates require an active monitor inside the time window. Failed or uncertain sends require manual inspection. The rate limit defers messages. State and sample reports are local to the VS Code profile, pruned after seven inactive days on a subsequent run. Saved incident files remain. Changes to model or mail configuration separate groups. Do not change settings with deferred mail outstanding. Optional DEV metadata mirror instructions are in DEV/INSTALL.txt. No PROD changes.


## Auto Monitor

Install the VSIX, reload VS Code and connect to the trusted writable DEV profile in `ibmiAgentBridge.allowedWriteConnection`. Reuse your incident settings. Check incidentLibrary, allowedWriteLibraries and allowedCallPrograms (e.g. DEVLIB/AIMON04). Click **AIMON Stopped** or run **Start Auto Monitor**, pick an approved Copilot model and choose whether to email. Set incidentEmailTo in User Settings to enable mail.

While awake and connected, the extension checks MONQUEUE immediately and every 60 seconds within the window, skipping busy ticks. A first-time permission check may use a short prompt. Empty polls never request inference. It processes the oldest pending incidents sequentially using log excerpts, up to 12 members. Use approved data only. Redaction is partial. Briefs are stored locally and members marked DONE even without email. Mail follows completion. Check delivery separately before retrying.

Click the active status to stop. Submitted operations may still complete. Use **Show Monitor Log** after errors and restart manually after errors or after reload when Auto Start is off. Equal monitorStartTime and monitorEndTime mean all day. For example set 00:00 and 09:00 (exclusive) in monitorTimeZone America/Toronto. PROD scheduling is independent.

[English](./README.md) | [ภาษาไทย](./USER_GUIDE_TH.md)

[Bridge source](./bridge/) · Build version 0.3.5 with Python 3 from the repository root using `python bridge/build.py`.

Version 0.2.7 added `#ibmiRunCommand` for ILE compilation and non-interactive calls.

A VS Code extension for GitHub Copilot Chat and Code for IBM i. It reuses the active IBM i connection and contributes tools for SQL queries, finding ended jobs, and finding, reading, creating and updating source members. It has no runtime npm dependencies, stores no IBM i credentials, and supports explicit compile commands. Source returned by a tool is available to the selected AI model. Use your organization's approved model and source scope.

### Incident email in 0.3.5

HTML tables show job details, assessment, evidence, program calls and optional SFTP rows. DEV observations are hypotheses only. Calls inferred from DEV must be labelled. This update adds no database access. Very long briefs switch to a compact layout.

## Investigate an AIMON incident

Use **#ibmiInvestigateIncident list pending incidents only** to preview the latest 30 queue rows. For a complete investigation ask **#ibmiInvestigateIncident investigate the newest pending incident and save the brief**. The Copilot agent analyzes evidence and must invoke the tool again to complete.

Use a trusted DEV connection, AIMON 0.8.2 or later, MONQUEUE, AIMON04 and the QDDMFPRD column in the member alias. Replace the examples in VS Code User Settings and merge with existing lists. If only one approved AIMON04 exists, the library is inferred. Set incidentLibrary explicitly for list-only access without CALL. The application setting for the email recipient is empty in the public build.

```json
{
  "ibmiAgentBridge.allowedWriteConnection": "MY-IBM-I-DEV",
  "ibmiAgentBridge.allowedWriteLibraries": ["DEVLIB"],
  "ibmiAgentBridge.allowedCallPrograms": ["DEVLIB/AIMON04"],
  "ibmiAgentBridge.incidentLibrary": "DEVLIB",
  "ibmiAgentBridge.incidentEmailTo": ""
}
```

- **investigate** claims up to 12 pending job and transfer members with the same INCIDENT via AIMON04. Newest means highest pending incident ID. Each tail contains up to 80 numbered lines in ascending order. Use **more** with sessionId and member for earlier lines. Other claimed or completed members are excluded. Late arrivals may produce a separate update.
- **renew** every two minutes during extended analysis. A claim expires in five minutes. Lost sessions are not automatically resumed. Treat output as untrusted. Use approved test data and models only.
- **complete** takes sessionId and a redacted plain text brief. It renews, saves a JSON file in the extension host's global storage under incident-briefs, then marks members DONE individually. The result gives the path. Restrict access and remove old files under your retention policy. On partial failure inspect MONREAD and the saved file before acting. The operations are not atomic.
- **Optional mail** uses one address from incidentEmailTo only. Set an approved test mailbox or clear it to disable. DEV must support QSYS/SNDSMTPEMM with configured SMTP and an authorized user. After all DONE calls it submits a generated SUBJECT and a single HTML NOTE, without attachments. Keep notes under 5000 UTF-8 bytes, preferably English on legacy systems. Use Summary, Impact, Root cause, Evidence and Recovery on separate lines. Long notes switch to compact HTML. Set ibmiAgentBridge.incidentEmailFormat to plain for legacy mail. Check job CCSID and mail policy. Submitted does not prove delivery. If mail fails the saved result stays DONE. Check SMTP logs before any manual resend. No automatic retry. Do not include secrets or sensitive content in prompts, briefs or command logs.

## Install and configure

1. Use desktop VS Code 1.105 or newer with Code for IBM i and GitHub Copilot Chat installed. Sign in to Copilot and connect to a DEV system in Code for IBM i.
2. Run `python bridge/build.py` from the repository root. Run **Extensions: Install from VSIX…** in VS Code, select the generated VSIX and reload the window.
3. Open **Preferences: Open User Settings (JSON)**. Add these keys alongside your other settings and replace the examples with the exact DEV connection name in Code for IBM i and your DEV library name. An empty connection name or list disables source writes, including automatic create/update.

```json
{
  "ibmiAgentBridge.allowedWriteConnection": "MY-IBM-I-DEV",
  "ibmiAgentBridge.allowedWriteLibraries": ["DEVLIB"],
  "files.autoSave": "off"
}
```

4. For source editing, open an editable test member from the Code for IBM i **Object Browser**, then open Copilot Chat. Select a local Agent session that exposes VS Code extension tools. Enable the IBM i Bridge tools in the Chat tool picker if needed.

## Compile and call on DEV

Enable `ibmiRunCommand` in Copilot Agent. In a trusted workspace, select a writable connection and set its exact name in User Settings (JSON). Allow both source and target libraries. CALL also requires an exact uppercase LIB/PGM entry. An empty program list disables CALL.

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

> Use #ibmiRunCommand to compile the saved RPGLE member DEVLIB/QRPGLESRC/AITEST01 into DEVLIB/AITEST01. Stop and summarize errors on failure. On success, call this no-argument test program once.

The command uses the connection library list. Set `replace: true` only to intentionally replace an existing object. Names start with an English letter and contain up to ten letters, digits or underscores.

CALL can change data. Verify the interface before supplying `parameters` such as `["001",2]`. Up to 20 simple character (1–32 characters) or DEC(15,5) constants are supported. There is no 5250 display or direct OUT parameter capture.

Check `code` and messages. Zero indicates command completion. Verify business results separately. When `truncated` is true, only the last 50,000 stdout and 20,000 stderr characters are available. For `outcome-unknown`, inspect the job and actual effects before any retry. Never automatically repeat CALL. Compile and CALL have been tested with mocks only.

## Available agent tools

| Tool | Purpose |
|---|---|
| `#ibmiRunCommand` | Compile saved members and call approved non-interactive programs on DEV. |
| `#ibmiUpdateMember` | Create a source member or update a saved member and save automatically; no compile. |
| `#ibmiRunSql` | Query Db2 for i using the active connection; return bounded JSON rows. |
| `#ibmiFindMembers` | Locate exact source-member names across the member search scope. |
| `#ibmiFindReferences` | Find textual candidates in saved source using FNDSTRPDM and extra libraries. |
| `#ibmiFindEndedJobs` | Find ended QBATCH jobs in QHST; default window starts at the latest 22:00 Montréal time. |
| `#ibmiReadMember` | Read a saved member by library, source file and member. |
| `#ibmiReadActive` | Read the active member editor, including unsaved changes. |
| `#ibmiProposePatch` | Open a diff from an active-member snapshot; apply and save remain user actions. |

SQL queries and member reads use the active IBM i profile's authority. The source-write allowlist is required for reviewed patches and automatic create/update, not for running SQL queries. SQL does not need a source member open. This package does not merge Code for IBM i's source and does not provide an HTTP server or web login on port 3010.

## Find source and review impact

- **`#ibmiFindMembers`** finds an exact member name, case-insensitively, and lists each visible `LIBRARY/SOURCEFILE/MEMBER` location. Open the desired copy with `#ibmiReadMember`.
- **`#ibmiFindReferences`** uses IBM i PDM's `FNDSTRPDM` to find saved source members that contain an IBM i name. It searches only the libraries under `extraSearchLibraries` for the active connection. Results are case-insensitive substring matches and may include comments, literals, and longer names. Read candidate members to verify calls or find exact lines.

Member lookup starts with the SQL job's `*LIBL`, then adds the connection's configured current and user libraries, followed by any extra libraries. Configure the extra libraries under the exact connection name in VS Code User Settings:

```json
{
  "ibmiAgentBridge.extraSearchLibraries": {
    "MY-IBM-I-DEV": ["COMMONSRC", "SHAREDSRC"]
  }
}
```

Both tools limit the search to catalog-visible source physical files named QCBLLESRC, QCLLESRC, QCLSRC, QCMDSRC, QDDSSRC, QLBLSRC, QMENUSRC, QPNLSRC, QQMFORMSRC, QQMQRYSRC, QRPGLESRC, QRPGSRC, QSQLSRC, QTEMPSRC, and QTXTSRC.

Member lookup requires `QSYS2.LIBRARY_LIST_INFO`, `QSYS2.SYSMEMBERSTAT`, and `QSYS2.SYSTABLES`. The reference search requires the Code for IBM i connection SQL runner, PDM, `QSYS2.QCMDEXC`, `QSYS2.SYSTABLES`, `QSYS2.SPOOLED_FILE_INFO`, and `SYSTOOLS.SPOOLED_FILE_DATA`, plus authority to read the source and generated spooled files.

Reference search uses `OPTION(*NONE)` and `PRTMBRLIST(*YES)`. It returns the PDM member-list report grouped by source file. Reports are held to prevent printing. After reading a complete report, the Bridge attempts to delete its exact spool. A truncated preview retains the held spool and returns its identity for review in WRKSPLF. A failed or interrupted read can also leave a held spool, identifiable by the reported name when available. A missing report or an error means the file's result is unverified.

Example Copilot prompts:

> Use #ibmiFindMembers to find all copies of ORD001. Follow nextCursor until the search is complete and report the libraries searched.

> Use #ibmiFindReferences for ORD001. Continue with each nextCursor. List candidate members and any files with missing, truncated, or failed reports.

Member lookup returns up to 100 matches per page. Reference search processes up to four source physical files per page and returns up to 100 report lines per file. Pass the exact `nextCursor` back with the same name to continue. Restart the search if the source file inventory changes during pagination.

## Find ended QBATCH jobs

`#ibmiFindEndedJobs` reads QHST through `QSYS2.HISTORY_LOG_INFO`. It matches a job's `CPF1164` end message to its preceding `CPF1124` start message in the QBATCH subsystem. Results include qualified job name, start and end time in IBM i system time, and the original end message. The end code is parsed when present in English text. Detailed job logs require a separate retrieval step.

Optionally add this setting under the exact connection name:

```json
{
  "ibmiAgentBridge.batchJobUsers": {
    "MY-IBM-I-DEV": ["BATCHUSR", "CTMUSR"]
  }
}
```

An empty or missing list searches all job users visible in QHST. A user supplied to the tool narrows the configured list. The job user is the user component of the qualified job name.

> Use #ibmiFindEndedJobs to find ORDLOAD runs that ended in QBATCH in the last 8 hours.

By default, the end window begins at the most recent 22:00 Montréal time, accounting for daylight saving. Leave `hours` out to use this window or supply `hours` for a relative lookback. The Bridge assumes the IBM i system clock follows Montréal time (`America/Toronto`) unless configured otherwise. If the system clock is in another zone, add its IANA time zone under the connection name, for example:

```json
{
  "ibmiAgentBridge.batchJobSystemTimeZones": {
    "MY-IBM-I-DEV": "UTC"
  }
}
```

The response reports both the UTC cutoff and the cutoff used in IBM i system time. The tool returns up to 50 runs, latest first. If the result is truncated, narrow by job name, user, or hours. The start-message search extends 24 hours before the end window. Jobs whose start or end messages were suppressed or expired, or whose start is outside that lookback, may be absent. QBATCH identifies the subsystem in this search.

## Read and edit

- **`#ibmiReadActive`** reads the active member editor, including unsaved text.
- **`#ibmiReadMember`** reads a member by library, source physical file and member name without its extension, returning a snapshotId for automatic update. Read access follows the active IBM i profile and is independent of the write allowlist.
- **`#ibmiProposePatch`** accepts a snapshot ID from the active-member tool and exact, unique text replacements. A proposal requires a clean, writable editor and opens a read-only diff.

Try this on a disposable DEV member:

> Use #ibmiReadActive to read the open member. Use #ibmiProposePatch to change the text of one existing comment to AI edit test. Keep the original comment marker and fixed-format columns.

Review the diff, then run **IBM i Agent Bridge: Apply Reviewed Patch** or **IBM i Agent Bridge: Discard Patch** from the Command Palette. Apply updates the editor buffer after confirmation. Review the editor and press **Ctrl+S** yourself to save through Code for IBM i. Reopen the member to verify it on the server. The bridge checks the connection, editor version, and the provider's saved source at preview and apply. It does not lock the member, so coordinate concurrent changes before saving.

Source reads and patch results are limited to 100,000 characters. A patch accepts 1–20 exact, unique, non-overlapping text replacements. Keep a clean active editor open while proposing and applying.

Patch proposals in this version target standard `member:` documents with `LIBRARY/SOURCEFILE/MEMBER` paths. IFS streamfiles and ASP-prefixed member paths are outside its patch scope. If the preview reports that the editor and remote source differ, reopen the member and retry. Check RPG fixed-format columns, source record length and compile in DEV using your existing workflow.

## Build

Open the `bridge` directory. The extension uses plain JavaScript with no runtime npm dependencies.

```sh
npm test
npm run check
npx @vscode/vsce@4.1.0 package --no-dependencies
```

The tests use Node's built-in test runner. The documented package command requires access to npm. Source files include `extension.js`, `source-search.js`, `job-search.js`, `sql-query.js`, `command.js`, `member-write.js`, and the three test files under `test/`.


## Query data with the AI agent (0.2.5)

`#ibmiRunSql` runs a single Db2 for i `SELECT` or `WITH ... SELECT` query on the active Code for IBM i connection. No additional database password or port 3010 server is needed. Connect in Code for IBM i, enable **ibmiRunSql** in Copilot Agent's tool picker, then ask:

> Use #ibmiRunSql to run SELECT CURRENT_USER AS CURRENT_USER_NAME, CURRENT_TIMESTAMP AS SERVER_TIME FROM SYSIBM.SYSDUMMY1.

> Use #ibmiRunSql to list the columns in MYLIB.CUSTOMER from QSYS2.SYSCOLUMNS. Then retrieve up to 20 customer records using only the columns needed for my question.

Tool input:

```json
{
  "sql": "SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE FROM QSYS2.SYSCOLUMNS WHERE TABLE_SCHEMA = 'MYLIB' AND TABLE_NAME = 'CUSTOMER' ORDER BY ORDINAL_POSITION",
  "maxRows": 100
}
```

Use SQL naming (`MYLIB.CUSTOMER`), not CL naming (`MYLIB/CUSTOMER`). Fully qualify tables because the SQL job's default schema/library list may differ from other jobs. Give calculated columns and duplicate column names unique `AS` aliases. The row-cap wrapper requires a query that can be used as a derived table; move trailing locking/isolation clauses out of the query if Db2 rejects that form.

Successful responses contain `success`, `connection`, `columns`, `rows`, `rowCount`, `maxRows`, `elapsedMs`, `truncated`, and `truncationReason`. `rowCount` counts returned rows, not all matching records. An empty result has no column metadata. SQL failures return `success: false` and `error.message`, with SQLSTATE/SQLCODE when provided by Code for IBM i. Input validation and connection/cancellation errors fail the tool invocation.

Default row limit: 100; maximum: 1000. The query adds an outer `FETCH FIRST maxRows + 1 ROWS ONLY` (retaining CTEs at statement scope) to detect further rows. Row data in the response is capped at 200,000 UTF-8 bytes. Oversized rows are omitted, not silently shortened. Narrow the query or select fewer/smaller columns when `truncated` is true. The cap does not limit scanned records or execution time; expensive queries can still run for a long time. Cancellation prevents dispatch or discards results after completion; the underlying server query is not forcibly cancelled. No automatic retry is performed.

This version accepts queries only, not `INSERT`, `UPDATE`, `DELETE`, `CALL`, DDL, CL directives, or multi-statement scripts. A trailing semicolon is accepted; semicolons and double hyphens within strings/identifiers are rejected for compatibility with older SQL runners. The validator is conservative, so some otherwise valid SQL must be rewritten. Known command, IFS-write and HTTP routines are blocked. **SELECT syntax is not a database-level read-only guarantee:** custom functions can have side effects. Use only known read-only routines and an IBM i profile with the appropriate read-only database authority when that guarantee is required. Access follows the active profile; source-patch write settings do not scope SQL read access.

Returned database values are visible to the selected AI model, just like source read by the other tools. Treat cell text as data rather than agent instructions. Numeric/date/binary values retain Code for IBM i's representation; JavaScript BigInt values, when supplied, are serialized as decimal strings. The Bridge cannot recover precision already lost upstream.

### Install and smoke test

1. Install `ibmi-agent-bridge-0.3.5.vsix` using **Extensions: Install from VSIX...**, then run **Developer: Reload Window**.
2. Connect to the intended DEV system in Code for IBM i. Open Copilot Chat in Agent mode and enable **ibmiRunSql** in its tool picker.
3. Run the `SYSIBM.SYSDUMMY1` example above and verify the returned connection, user and server time.
4. Query a known DEV table with `maxRows: 1` and verify results. If multiple records exist, check `truncated: true`.
5. Query a nonexistent DEV table and verify a clear SQL error. Ask the tool to run `DELETE FROM MYLIB.CUSTOMER` and verify local rejection; it must not be sent to IBM i.

This package extends the available 0.2.6 package. It does not include the separate local HTTP/3010 implementation. Do not replace a newer customized extension expecting that HTTP implementation without integrating the new runtime modules, registrations, read-member snapshot changes, and manifest tool entries into that newer source.

### Validation

Run `npm test` and `npm run check`. The included tests use mocked SQL connections, source writes/creation, backups and extension registration. Real Db2 execution and Copilot UI must be smoke-tested on your DEV system; they cannot be validated without an IBM i connection.


## Troubleshooting

| Symptom | Check |
|---|---|
| Agent cannot see a tool | Install 0.3.5, reload VS Code, use an Agent session exposing local extension tools, and enable the tool in the picker. |
| No active connection | Connect in Code for IBM i first; verify the intended system before querying. |
| SQL table/column not found | Use the actual SQL names and fully qualified schema/table; inspect `QSYS2.SYSCOLUMNS` when authorized. |
| No SQL runner / SQL service error | Inspect Code for IBM i Output and its SQL setup. IBM i services and profile authority must be available on that system. |
| Query rejected by validation | Submit one SELECT or WITH ... SELECT. Avoid command directives, writes, scripts, semicolons/double hyphens inside quoted content, and blocked routines. |
| SQL results truncated | Narrow the WHERE clause, request fewer/smaller columns, or increase maxRows up to 1000. Truncation never means the full result is shown. |
| Empty SQL result | No matching rows; the API does not supply column metadata for empty results. |
| References omit a library | Add it under the exact active connection name in extraSearchLibraries, even if it is already in the library list. |
| PDM report incomplete | Follow nextCursor, inspect error/no-report/truncated states, and review retained spool identities in WRKSPLF. |
| No ended job found | Verify QHST retention, CPF1124/CPF1164 availability, QBATCH start subsystem, user filters and system time zone. This does not prove the job did not run. |
| Patch says member changed/closed/dirty | Save pending edits, keep a clean member selected, read it again and regenerate the patch. |

Validation for 0.3.5: 94 automated tests and JavaScript syntax checks passed. Real Db2 queries, service compatibility and the Copilot UI still require testing against your DEV system.


## Automatically create or update source (0.3.5)

`#ibmiUpdateMember` is one tool with two explicit modes. It saves source directly through Code for IBM i. You do not need to open a member tab, apply a diff or press Ctrl+S. Copilot's own tool approval controls may still apply. The existing reviewed-patch workflow remains available separately.

Configure the same exact DEV `allowedWriteConnection` and `allowedWriteLibraries` shown above. The connection must be writable, the workspace trusted, and the target path not protected in Code for IBM i. **Close target member editors before using direct write**, including clean editors, to avoid stale editor buffers after upload. Save or discard existing unsaved edits yourself; the agent must never discard them just to satisfy this requirement. The direct-write path does not require `files.autoSave` to be off; the reviewed-patch path still does.

### Update an existing member

1. Use `#ibmiReadMember` with library/sourceFile/member to obtain source and a snapshotId.
2. Call `#ibmiUpdateMember` with `mode: "update"`, that snapshotId and exact text replacements.
3. Check the result for `success: true`, `status: "updated-and-saved"` and `readbackVerified: true`.

```json
{
  "mode": "update",
  "snapshotId": "<exact snapshotId from ibmiReadMember>",
  "changes": [
    { "oldText": "old exact source text", "newText": "replacement source text" }
  ]
}
```

> Use #ibmiReadMember to read DEVLIB/QRPGLESRC/ORD001, then use #ibmiUpdateMember in update mode to make the requested change and save it. Report the saved member and backupUri. Do not compile yet.

A read snapshot expires after 30 minutes; only the latest 20 are retained in memory. Extension reload requires reading again. A snapshot is bound to its connection and member and is consumed before an upload attempt. Use 1–20 exact, uniquely matching, non-overlapping replacements. A snapshot from `ibmiReadActive` is for the reviewed-patch workflow, not this tool. Reads before upload detect changes since the snapshot and changes while preparing the backup. This is an optimistic check, **not a host-level member lock**: concurrent edits in the final check/write window remain possible. Coordinate source ownership during writes.

### Create a new source member

Use `mode: "create"` with library, sourceFile, member, sourceType and full source. The library and source physical file must already exist. The Bridge uses `ADDPFM` and then uploads source; it does not create libraries, source files, IFS files or compiled program objects. If the member exists, creation stops; use read + update instead. ADDPFM also protects against another session creating the same member between the inventory check and creation.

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

> Use #ibmiUpdateMember in create mode to create DEVLIB/QRPGLESRC/AITEST01, source type RPGLE, with the requested source. Save it and report the result. Do not overwrite an existing member and do not compile yet.

Creation requires authority to ADDPFM; both modes require authority to write the source member. Names and source types are limited to 10 characters. Source is limited to 100,000 characters and must preserve fixed-format columns where applicable. Direct upload can reset source record dates and does not preserve original source sequence/date metadata. Backups preserve source text, not that metadata.

### Backup, outcome and later validation

Before remote mutations, the Bridge writes a JSON record under the extension host's persistent global storage `member-backups/<operationId>.json`. Update records contain original and intended source; create records contain intended source and a null original. `backupUri` identifies the record. Records persist across reloads and are not automatically deleted; manage them according to your source-retention rules. A backup failure prevents remote mutation.

The Bridge reads the saved source back and compares it with the intended text, ignoring CRLF/LF differences and one terminal newline while preserving source spaces. This is a storage check only. It does not compile, run syntax/semantic checks, run a program, or validate business behavior. Successful results explicitly report `compiled: false` and `functionalValidation: "not-run"`.

If creation or upload was attempted but completion cannot be verified, the tool returns `success: false`, `status: "requires-inspection"`, mutation-attempt flags and backupUri. **Do not automatically retry or restore a backup**: first inspect the actual member and coordinate any recovery. A failed create/upload can leave an empty or partially written new member. There is no automatic member deletion or rollback. Once a remote mutation starts, cancellation does not guarantee it stops; the tool attempts to finish readback and report the outcome.

For an initial DEV smoke test: create a disposable member, read it with ibmiReadMember, update one comment and confirm it by reading again. Then try create again with the same name and confirm it is rejected. Verify stale snapshots are rejected after a separate edit. Do not begin with a production or shared critical member. The tests in this release are mocked; live IBM i write behavior and CCSID/record-length handling still need verification on your DEV system.
