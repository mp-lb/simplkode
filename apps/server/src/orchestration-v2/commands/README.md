# Commands

The engine's front door. `Orchestrator.ts` is the `OrchestratorV2` service: it takes a command, records a receipt, routes it to the handler for its concern and commits the events the handler returns. `CommandPolicy.ts` decides how a message is dispatched (start, queue, steer), `ThreadCommandExecutor.ts` runs one command per thread at a time, and `UserFacingErrors.ts` turns dispatch failures into messages for clients.
