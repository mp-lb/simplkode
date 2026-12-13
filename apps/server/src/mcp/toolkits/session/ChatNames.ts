import type { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import type * as Effect from "effect/Effect";

/** Reading and changing a chat's name, which the engine keeps as its thread's title. */
export interface ChatNames {
  readonly get: (
    id: SessionId,
  ) => Effect.Effect<string, OrchestratorMcpFailure>;
  readonly set: (
    id: SessionId,
    name: string,
  ) => Effect.Effect<void, OrchestratorMcpFailure>;
}
