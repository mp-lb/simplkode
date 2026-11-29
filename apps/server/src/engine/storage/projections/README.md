# Projections

The read models the engine keeps in SQLite, updated from events and read by everything else. `ProjectionStore.ts` is the service: its interface is composed of one piece per concern, and its layer builds each piece from the module below that implements it.

- `projectionWriter.ts` (`ProjectionWriterShape`): applies each committed event to the projection tables.
- `threadShellReads.ts` (`ThreadShellReadsShape`): thread shells and lists, the summaries the session list shows.
- `threadRecordReads.ts` (`ThreadRecordReadsShape`): whole-thread projections, records, snapshots and windows, read by `canonicalProjection.ts` over the window `retainedWindow.ts` keeps.
- `recordReads.ts` (`RecordReadsShape`): point reads of a thread, run, message or turn item, queue state, counts and attachments.
- `controlContextReads.ts` (`ControlContextReadsShape`): what starting, steering and stopping a turn reads.
- `recoveryReads.ts` (`RecoveryReadsShape`): what recovery reads after a restart or a usage limit.
- `timelineReads.ts` (`TimelineReadsShape`): transcript windows, over a cached index of each thread's timeline.

Shared pieces: `projectionSql.ts` (the SQL client and shared query fragments), `projectionCodecs.ts` (row shapes and JSON codecs), `projectionTypes.ts` and `projectionErrors.ts` (what the interface returns and fails with), `inMemoryProjection.ts` (applying events to a projection in memory, for command handlers), `threadShell.ts` and `turnItemVisibility.ts` (shell and visibility rules), `providerBatchProjection.ts` (batched provider writes), and `deferredCommandMessage.ts` and `delegatedTaskMessage.ts` (SQL conditions).
