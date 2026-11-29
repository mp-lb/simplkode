import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import type * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type { AcpSessionRuntimeStartResult } from "./options.ts";

export interface AcpStartedState extends AcpSessionRuntimeStartResult {}

export type AcpStartState =
  | { readonly _tag: "NotStarted" }
  | {
      readonly _tag: "Starting";
      readonly deferred: Deferred.Deferred<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError>;
    }
  | { readonly _tag: "Started"; readonly result: AcpStartedState };

export type AcpInitializeState =
  | { readonly _tag: "NotStarted" }
  | {
      readonly _tag: "Starting";
      readonly deferred: Deferred.Deferred<
        EffectAcpSchema.InitializeResponse,
        EffectAcpErrors.AcpError
      >;
    }
  | { readonly _tag: "Started"; readonly result: EffectAcpSchema.InitializeResponse };

export interface AcpActivePrompt {
  readonly fiber: Fiber.Fiber<EffectAcpSchema.PromptResponse, EffectAcpErrors.AcpError>;
  readonly completed: Deferred.Deferred<void>;
  /** Settles once the prompt is queued to the agent, or its call has ended without that. */
  readonly queued: Deferred.Deferred<void>;
}

// A fiber stopped before its call began never settles queued, so its end counts too.
export const awaitPromptQueued = (prompt: AcpActivePrompt) =>
  Effect.raceFirst(Deferred.await(prompt.queued), Fiber.await(prompt.fiber).pipe(Effect.asVoid));
