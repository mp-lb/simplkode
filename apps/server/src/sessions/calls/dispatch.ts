import type { EngineCommand } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";

/** Sends one command to the engine. */
export const dispatch = (deps: SessionsDeps, command: EngineCommand) =>
  deps.engine.dispatch(command).pipe(Effect.mapError(rejected));
