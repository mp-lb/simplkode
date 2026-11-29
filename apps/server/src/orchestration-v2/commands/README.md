# Commands

The engine's front door: the `OrchestratorV2` service takes a command, runs its handler under the thread's lock, and commits the handler's events and effects with a receipt.

- `Orchestrator.ts`: the service's interface and its wiring. It builds the context, then each concern's handler module, and returns the service.
- `orchestratorContext.ts`: what every handler shares: the engine's services, event and projection helpers, and forwarders to the receipt dispatch.
- `routeCommand.ts`: the dispatcher. One `switch` routes each command type to the handler for its concern.
- `receiptDispatch.ts`: takes the thread locks, records receipts, replays repeated command ids and commits the outcome.
- `eventReactions.ts`: follows the event stream and reacts to run updates, finished runs and settled child work.
- `OrchestratorErrors.ts`, `commandThreadId.ts`: the dispatch errors, and which thread a command locks.
- `CommandPolicy.ts` decides how a message is dispatched (start, queue, steer), `ThreadCommandExecutor.ts` runs one command per thread at a time, and `UserFacingErrors.ts` turns dispatch failures into messages for clients.

Handlers live with their concern: `threads/threadCommands.ts`, `runs/messageDispatch.ts`, `subagents/delegatedTaskCommands.ts` and so on. See [docs/internals/engine.md](../../../../../docs/internals/engine.md).
