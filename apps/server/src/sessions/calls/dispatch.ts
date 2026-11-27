import {
  ORCHESTRATION_V2_WS_METHODS,
  type OrchestrationV2Command,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import { rejected } from "../rejected.ts";
import type { SessionsDeps } from "../SessionsDeps.ts";

/** Sends one command to the engine. */
export const dispatch = (deps: SessionsDeps, command: OrchestrationV2Command) =>
  deps
    .engine(ORCHESTRATION_V2_WS_METHODS.dispatchCommand, command)
    .pipe(Effect.asVoid, Effect.mapError(rejected));
