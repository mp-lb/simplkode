# Starting a queued run

The steps of `startNextQueuedRunOnce` in `../queuedRunStart.ts`, which starts the next queued run once the thread is idle. The types they share are in `queuedRunStartTypes.ts`.

- `selectQueuedRun.ts` picks the run (on an idle, active thread, after cancelling stale question wakes, unless a usage limit holds the queue), and `holdQueueAfterProviderFailure.ts` holds the queue when the run's provider is disabled or just failed.
- `resolveQueuedRunIdentity.ts` settles the run's ordinal and finds the records it starts from.
- `planQueuedProviderThread.ts` picks the provider thread it starts on and plans the provider switch; `releaseSwitchedSessions.ts` chooses the sessions to detach, or holds the queue while a session it would resume runs background work.
- `prepareQueuedHandoff.ts` resumes a native thread across instances or prepares a context handoff, and `prepareQueuedExecution.ts` the checkpoint scope, provider session and thread, and how the queue delivered the run.
- `buildStartingRun.ts`, `buildQueuedTurnItems.ts` and `executionIdentityEvents.ts` build the records, and `writeQueuedRunStart.ts` writes them with the detach and `provider-turn.start` effects.
