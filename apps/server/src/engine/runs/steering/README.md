# Steering a run

The steps of `dispatchSteerIntoRun` in `../steering.ts`, which steers a running turn with a new message. The types they share are in `steerIntoRunTypes.ts`.

- `resolveSteerTarget.ts` checks the steer against its target run and finds the running provider turn and session it joins.
- `planSteeringSelection.ts` asks the run's adapter how a new model selection applies, and `decideSteeringPolicy.ts` decides whether the steer joins the running turn or restarts it.
- `steerActiveTurn.ts` joins the running turn: the message and a `provider-turn.steer` effect. `appendSteeringMessage.ts` emits the steer's message and turn item, for both paths.
- A restart: `planSteeringRestart.ts` plans the next attempt and whether the run moves to another provider thread (`prepareRestartHandoff.ts`) or session; `buildRestartRecords.ts` builds the restarted run, attempt, root node and checkpoint scope; `emitRestartEvents.ts` emits them, `emitHandoffTurnItem.ts` the handoff's turn item, and `queueRestartEffect.ts` queues the `provider-turn.restart` effect.
