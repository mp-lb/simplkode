# Runs and turns

A run is one turn of work on a thread.

- Commands: `messageDispatch.ts` (`message.dispatch`: start, queue or steer a run, in steps under `messageDispatch/`), `steering.ts` (steering a running turn, promoting a queued message; its steps are in `steering/`), `queueCommands.ts` (reorder, cancel, edit, start, resume), `runInterruptCommands.ts` (`run.interrupt` and friends) and `runSettlement.ts` (settling an interrupted or stopped run).
- The queue: `queuedRunStart.ts` starts the next queued run (its steps are in `queuedRunStart/`), `queueRecovery.ts` keeps it moving after runs end or the server restarts, `runUpdateReactions.ts` reacts to run changes, and `QueuedRunOrder`, `queueHelpers.ts` and `runHelpers.ts` hold the shared rules.
- Starting a provider turn: `ProviderTurnStartService` is the service; `startProviderTurn.ts` does the work (opening or resuming the provider session, delivering context and the prompt) as a sequence of steps in [`startProviderTurn/`](startProviderTurn/README.md), with `turnStartRunControls.ts`, `turnStartFailures.ts` and `turnStartContext.ts`.
- Running it: `RunExecutionService` executes a turn, routing the provider's events into the run (`providerEventRouting.ts`, `ProviderEventIngestor`, `assistantStreaming`, `toolOutputImageBytes`), ending its subagents (`runOwnedSubagents.ts`) and writing its final events (`finalRunEvents.ts`). Its steps live in `RunExecutionService/`.
- Controlling and finishing it: `ProviderTurnControlService` steers and interrupts, `RunFinalizationService` and `RunMetrics` finish.
- `runInterruptResult` builds the interrupt marker.
