# Running a root turn

`RunExecutionService.startRootRun` runs one turn as a short sequence of steps; each step lives here. The service file builds the modules that need services (`makeX(...)`) once, in dependency order.

- Before the turn: `failedTerminalEvent.ts` (the failed terminal the engine writes when it ends a run itself), `prepareRootRun.ts` (reads the streaming mode and rechecks ownership, failing the run if preparation fails) and `openRootRunState.ts` (subscribes to the session's events and creates the run's `RootRunState`, the state every later step shares).
- Ingesting provider events: `forkProviderEventIngestion.ts` forks the consumer. Each event is routed (`routeEvent.ts`), ingested (`ingestEvent.ts`, storing through `ingestDelivered.ts`) and tracked (`trackChildLifecycle.ts`); `shouldStopProviderEventIngestion.ts` decides when the subscription can close. Held assistant text is flushed on idle ticks (`scheduleIdleFlush.ts`, `flushIdleAssistantText.ts`, `closeIdleFlush.ts`).
- Ending the run: `finalizeRootRun.ts` writes the final events from the root terminal. When ingestion fails, `failRootRunAfterIngestion.ts` fails the run, interrupting the abandoned turn (`interruptAbandonedRootTurn.ts`) and ending work lost with the provider runtime (`endWorkLostAfterRootRun.ts`, from the stored rows `loadTrackedWork.ts` reads).
- Starting the turn: `startRootProviderTurn.ts` calls the session (`providerTurnStart.ts` picks resume, compaction or a new turn) and fails the run if the start fails.
- Shared: `RunExecutionStartError.ts`, `RunExecutionIngestError.ts` and `isTerminalProviderTurnStatus.ts`.
