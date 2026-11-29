# The engine

The engine is the chat engine ported from T3 Code, in `apps/server/src/engine`. It takes commands, runs agents' turns through the providers, and keeps every thread's state as events and projections in SQLite. Clients never see it: the sessions interface (`apps/server/src/sessions`, see [sessions-interface.md](sessions-interface.md)) is the only code that talks to it. What it keeps from T3 and what it dropped is in [engine-inventory.md](engine-inventory.md).

## Names

The engine's names are its own. T3 called the engine orchestration v2 and gave most of its names a `V2`; cleanup phase 4 dropped the version:

- **Contracts** (`packages/contracts/src/engine.ts`) have bare names: `ThreadShell`, `Run`, `TurnItem`, `ExecutionNode`, `DomainEvent`. A name that would clash with another type or a global takes the `Engine` prefix: `EngineCommand`, `EngineNotification` (with `EngineNotificationOutcome` and `EngineNotificationSource`), `EngineSessionCapabilities`, `EngineUserInputQuestion` and `EngineDelegatedCompletionDelivery`.
- **Services** are named for what they do, with no suffix: `Orchestrator`, `ProjectionStore`, `EventSink`, `ProviderSessionManager`, `RunExecutionService`. Their service tags are `simplcode/engine/<Service>`, and their log messages start with `engine.`.
- **Modules** named after T3's `orchestrationV2` prefix use `engine` instead: `contracts/engine.ts`, `contracts/engineIdTable.ts`, `shared/engineThreadError.ts`, `shared/engineTimeline.ts`.
- **Providers**: the contract is `ProviderAdapter` (with `ProviderAdapterEvent`, `ProviderAdapterSessionRuntime` and so on), the engine finds adapters through `ProviderAdapterRegistry`, and each adapter is named for its provider: `ClaudeAdapter`, `OpenCodeAdapter` (`OpenCode2Adapter` for OpenCode 2.x), `AcpAdapter` and `AntigravityAdapter`. Provider packages' log messages start with `provider.`.
- **Storage**: the database is `state.sqlite` in the server's state folder. The engine's tables and indexes have no prefix (`projection_threads`, `projection_runs`, `effect_outbox`, `turn_item_positions`), beside the event log (`orchestration_events`) and command receipts (`orchestration_command_receipts`).
- **What keeps a 2**: OpenCode 2.x (`OpenCode2*`, `provider-opencode/src/server/v2/`), version 2 of the Agent Client Protocol in the ACP packages (`AcpSchemaV2`, `toV2InitializeRequest`), and the `subagent_v2` replay fixture, a scenario beside `subagent`.

The engine keeps its own vocabulary (threads, runs, turns, turn items, nodes), and the sessions interface translates it into sessions and entries. Don't merge the two.

## Layout

Each folder but `testkit/` has a README saying what its files own.

| Folder              | What it owns                                                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `commands/`         | The front door: the `Orchestrator` service, the dispatcher that routes each command to its handler, receipts and commits, the reactions to the engine's own events, the command policy, and the per-thread command lock.            |
| `threads/`          | Launching threads, the thread service the sessions interface and the tool server go through (dispatch, reads, stopping delegated tasks), message intake and attachments, thread commands (create, metadata, delete, stop), titles and viewers.                           |
| `runs/`             | Runs and turns: `message.dispatch`, queuing and steering, interrupts, starting provider turns, running them (routing provider events into the run), finishing them.                                                                 |
| `providerSessions/` | The engine's side of a provider: the adapter registry, the session manager that opens, resumes and releases provider sessions, runtime policy, which provider thread a run continues, switching provider or model, context handoff. |
| `recovery/`         | Recovering runs and provider sessions after a crash or restart.                                                                                                                                                                     |
| `subagents/`        | Delegated tasks and a harness's own subagents: their commands, delivering a finished task's result to its parent, finalising and recovering tasks, stopping subagents.                                                              |
| `runtimeRequests/`  | Approvals and questions: answering them and delivering answers to the provider.                                                                                                                                                     |
| `checkpoints/`      | Checkpoint records and rewinding.                                                                                                                                                                                                   |
| `storage/`          | The event store and event sink, command receipts, turn item positions and projection maintenance. `storage/projections/` holds the projection store, split by read model.                                                           |
| `effects/`          | The effect outbox and the worker that runs durable side effects (start a provider turn, interrupt, release a session, capture a checkpoint, generate a title).                                                                      |
| `readModels/`       | What clients read: the wire shape of projections and events, history paging, live stream budgets and live command output.                                                                                                           |
| `testkit/`          | Replay fixtures and harnesses: recorded provider transcripts run through the real engine.                                                                                                                                           |

`runtimeLayer.ts` wires every service into the production layer.

### How the big services are built

The large services are each one Effect layer whose state lives in a closure. To keep the files small, the closure is split the same way everywhere:

- a **context** module yields the services and creates the shared state (`commands/orchestratorContext.ts`, `storage/projections/projectionSql.ts`, `providerSessions/sessionManagerContext.ts`, `runs/runExecutionContext.ts`, `runs/turnStartContext.ts`);
- each **concern** is a module exporting one factory, `makeX(ctx)`, that takes the context plus the modules it calls and returns its functions;
- the service file builds the context, then each module in dependency order, and returns the service from their functions.

The Orchestrator's handlers can dispatch follow-up commands, but the receipt dispatch is built from every handler, so it comes last. The context holds forwarders (`dispatchWithReceiptEffect`, `dispatchWithReceipt`) that `commands/receiptDispatch.ts` binds once it's built.

The projection store's interface (`ProjectionStoreShape`) is itself composed of one interface per read model (`ProjectionWriterShape`, `ThreadShellReadsShape`, `ThreadRecordReadsShape`, `RecordReadsShape`, `ControlContextReadsShape`, `RecoveryReadsShape`), each implemented by the module of the same name.

## The life of a command

A command is a request to change a thread: send a message, stop, answer an approval, rename. The sessions interface sends them through `ThreadMessageIntake.dispatchCommand` (which claims uploaded attachments first) to `Orchestrator.dispatch`.

1. **Locks** (`commands/receiptDispatch.ts`, `dispatchWithReceipt`). The command takes its thread's lock (`ThreadCommandExecutor`), so one thread handles one command at a time. Messages also take a message-intake lock first, so they keep their order, and commands that can start a subagent's follow-up take the parent's lock too.
2. **Receipt** (`dispatchWithReceiptEffect`). A command id that already has a receipt is replayed: the caller gets the original result, or the original rejection.
3. **Routing** (`commands/routeCommand.ts`). One `switch` sends the command to its handler, such as `dispatchMessage` in `runs/messageDispatch.ts` or `dispatchThreadStop` in `threads/threadStop.ts`.
4. **Handling.** The handler reads the projections it needs, checks the command against them, and collects domain events (`run.created`, `turn-item.updated` and so on) and pending effects (`provider-turn.start`). It doesn't write anything: `ctx.emit` appends to the command's event list, and `getProjectionWithPendingEvents` lets later steps see earlier ones.
5. **Commit.** The receipt dispatch commits the events, the effects and the receipt in one transaction (`EventSink.commitCommand`). The sink appends the events to the event store and applies each to the projections (`storage/projections/projectionWriter.ts`). A command that fails, or produces nothing, records a rejected receipt instead.
6. **After the commit**, some commands start the queue (`startNextQueuedRun`) or offer delegated results to their parents.
7. **Effects** run outside the lock. `EffectWorker` takes committed effects from the outbox, runs them (starting a provider turn, interrupting, releasing a session), and retries them across restarts.
8. **Reactions** (`commands/eventReactions.ts`) follow the event stream: when a run ends they start the next queued run, release holds and requeue unread steers (`runs/runUpdateReactions.ts`), and they deliver deferred steers once a turn is running and finish delegated tasks when their children's work settles.

## The life of a turn

1. **A message arrives.** `message.dispatch` reaches `dispatchMessage` (`runs/messageDispatch.ts`), which runs its steps from `runs/messageDispatch/` in order: it reads the thread, drops stale deliveries (`skipStaleWake`, `skipStaleContinuation`), titles an untitled thread (`seedThreadTitle`), then plans the delivery (`planDispatch`): the command policy (`commands/CommandPolicy.ts`) and the dispatch rules decide whether it starts a run now, queues behind the active run, or steers it (`steerIntoActiveRun`, then `runs/steering.ts`). A steer is checked against its target run (`resolveSteerTarget`, in `runs/steering/`), then either joins the running turn (`steerActiveTurn`, a `provider-turn.steer` effect) or restarts it: `planSteeringRestart` plans the next attempt, handing off to another provider thread (`prepareRestartHandoff`) or replacing the session, and the restarted run's records are emitted with a `provider-turn.restart` effect.
2. **The run is created.** `resolveRunPlacement` decides between starting now and queuing. Starting now, `prepareImmediateStart` records the thread's model, plans a provider switch and picks the sessions to detach; `startOnCurrentProvider` or `startWithProviderSwitch` picks the provider thread the run continues (`providerSessions/providerThreadSelection.ts`), prepares a context handoff if needed (`prepareProviderSwitchHandoff`), and emits the run, its attempt, its root node, the user message and its turn item. It queues a `provider-turn.start` effect. A queued message becomes a queued run instead (`queueRun`), which `runs/queuedRunStart.ts` starts once the thread is idle. Starting it (`runs/queuedRunStart/`) picks the run, holds the queue on a provider failure or a busy session, chooses the provider thread and switch, prepares any handoff, checkpoint scope and session, then writes the start in one batch with its detach and `provider-turn.start` effects (`writeQueuedRunStart`).
3. **The turn starts.** The effect worker calls `ProviderTurnStartService`, whose `startProviderTurn.ts` opens or resumes the provider session (`ProviderSessionManager`), delivers any context handoff, starts the provider turn through the adapter, and hands it to run execution.
4. **The turn runs.** `RunExecutionService.startRootRun` runs its steps from `runs/RunExecutionService/`: it prepares the run (`prepareRootRun`: streaming mode and an ownership recheck), opens a `RootRunState` (the event subscription and everything the run tracks), forks the ingestion fiber (`forkProviderEventIngestion`) and starts the provider turn (`startRootProviderTurn`). The fiber reads the adapter's event stream until `shouldStopProviderEventIngestion` says the turn and its children have settled, then ends the run with `finalizeRootRun`, or `failRootRunAfterIngestion` when ingestion fails. `runs/providerEventRouting.ts` routes each event to the run or a subagent (`routeEvent`), `ProviderEventIngestor` turns it into domain events, and the event sink commits them in batches (`ProviderCommitBatch`). Approvals and questions become runtime requests, answered with `runtime-request.respond` (`runtimeRequests/`).
5. **The turn ends.** On the provider's terminal event, `runs/finalRunEvents.ts` writes the run's final state, ends what the run left open (`runs/runOwnedSubagents.ts`), and queues a checkpoint capture, which the effect worker runs through `RunFinalizationService`.
6. **The engine reacts.** The run update reaches `handleRunUpdate`: it settles a delegated task's delivery, releases held runs, requeues unread steers and starts the next queued run. A delegated task's result is delivered to its parent (`subagents/delegatedCompletionDelivery.ts`), which wakes it with a new run.
7. **The session idles.** With nothing running, the session manager releases the provider session after its idle timeout (`providerSessions/sessionRelease.ts`). The next message resumes it.

Stop works the same way: `thread.stop` (`threads/threadStop.ts`) interrupts the run (`runs/runInterruptCommands.ts`), ends native subagents and holds the queue; the interrupt effect reaches the provider, and the run settles (`runs/runSettlement.ts`).
