import type * as Duration from "effect/Duration";
import type * as Effect from "effect/Effect";
import type * as ProviderContinuationRequests from "@mp-lb/simplkode-provider-core/server/ProviderContinuationRequests";
import type { ProviderInstanceId, ThreadId } from "@mp-lb/simplkode-contracts";
import type { AcpAdapterFlavor, AcpAdapterNativeLogging } from "./flavor.ts";

export interface AcpAdapterOptions {
  readonly instanceId: ProviderInstanceId;
  readonly flavor: AcpAdapterFlavor;
  readonly clientTerminals?: {
    readonly environment?: NodeJS.ProcessEnv;
    readonly shellCommands?: boolean;
  };
  readonly nativeLogging?: (threadId: ThreadId) => AcpAdapterNativeLogging;
  readonly continuationRequests?: {
    readonly offer: (
      request: ProviderContinuationRequests.ProviderContinuationRequest,
    ) => Effect.Effect<void>;
  };
  readonly testHooks?: {
    readonly onDeferredFinalizeScheduled?: (debounce: Duration.Input) => Effect.Effect<void>;
    /** `cancelAfterPromptStarts`: Stop is holding `session/cancel` until the prompt starts. */
    readonly onCancelHeld?: () => Effect.Effect<void>;
    readonly afterPromptWireSettled?: () => Effect.Effect<void>;
    readonly afterPromptSettledWithBackgroundWork?: () => Effect.Effect<void>;
    readonly afterPromptCallback?: () => Effect.Effect<void>;
    readonly onNativeResponseLifecycle?: (event: {
      readonly generation?: number;
      readonly requestId?: string;
      readonly type:
        | "admission_rejected"
        | "failed"
        | "late_noop"
        | "registered"
        | "removed"
        | "timer_exited"
        | "timer_started"
        | "watcher_exited"
        | "watcher_started";
    }) => Effect.Effect<void>;
  };
}
