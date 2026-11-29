# Message dispatch steps

`../messageDispatch.ts`'s `dispatchMessage` handles `message.dispatch` as a sequence of steps, each in its own module here:

1. **Read the thread** (`dispatchProjection.ts`): `loadDispatchProjection`, and `reloadForProviderSwitch` to read the whole history when the message switches provider.
2. **Drop stale deliveries** (`staleDispatch.ts`): `skipStaleWake` (a steer follow-up or question wake that no longer applies) and `skipStaleContinuation` (manual, usage-limit and restart continuations, idle compactions on a busy thread). A skipped message is accepted without changing any work.
3. **Title the thread** (`titleSeeding.ts`): `seedThreadTitle` titles an untitled thread from its first message and queues title generation.
4. **Plan the delivery** (`dispatchPlan.ts`): `planDispatch` applies every rule in turn: the requested mode and goal commands (`dispatchModeResolution.ts`), the notification and delegated result checks (`ensureNotificationIsQueued.ts`, `resolveDelegatedCompletion.ts`), and the rules that move a message between steering and queuing (`dispatchModeAdjustments.ts`). It returns a `DispatchPlan` (`types.ts`).
5. **Steer** (`steerIntoActiveRun.ts`): a message that steers or restarts the running turn goes to steering.
6. **Place the run** (`runPlacement.ts`): `resolveRunPlacement` decides whether the run starts now or queues and on which model; `releaseHeldQueue` lets a person's message resume a held queue.
7. **Queue** (`queuedRun.ts`, with `queuedRunRecords.ts` and `queuedRunEvents.ts`): `queueRun` creates the queued run behind the active one, and stops the active run first when the plan says so.
8. **Start now** (`immediateStart.ts`): `prepareImmediateStart` records the thread's model, allocates the run, plans a provider switch and picks the sessions to detach. Then either `startOnCurrentProvider` (`currentProviderStart.ts`, with `startedRunRecords.ts` and `startedRunEvents.ts`) or `startWithProviderSwitch` (`providerSwitchStart.ts`, with `providerSwitchHandoff.ts`, `switchedRunRecords.ts` and `switchedRunEvents.ts`) emits the run and queues its `provider-turn.start` effect.
