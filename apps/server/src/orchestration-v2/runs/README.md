# Runs and turns

A run is one turn of work on a thread.

- Commands: `messageDispatch.ts` (`message.dispatch`: start, queue or steer a run), `steering.ts` (steering a running turn, promoting a queued message), `queueCommands.ts` (reorder, cancel, edit, start, resume), `runInterruptCommands.ts` (`run.interrupt` and friends) and `runSettlement.ts` (settling an interrupted or stopped run).
- The queue: `queuedRunStart.ts` starts the next queued run, `queueRecovery.ts` keeps it moving after runs end or the server restarts, `runUpdateReactions.ts` reacts to run changes, and `QueuedRunOrder`, `queueHelpers.ts` and `runHelpers.ts` hold the shared rules.
- Provider turns: `ProviderTurnStartService` starts them, `RunExecutionService` and `ProviderEventIngestor` route the provider's events into the run (with `assistantStreaming` and `toolOutputImageBytes`), `ProviderTurnControlService` steers and interrupts them, and `RunFinalizationService` and `RunMetrics` finish them.
- `runOutput` checks structured output and `runInterruptResult` builds the interrupt marker.
