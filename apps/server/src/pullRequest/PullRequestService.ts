// Stub for T3 Code's apps/server/src/pullRequest/PullRequestService.ts.
// Simplcode doesn't port pull requests: reads report that no host supports
// them, actions do nothing, and nothing refreshes after a turn. Grow this
// only as ported code needs more of the upstream interface.
import {
  PullRequestUnavailableError,
  type PullRequestActionInput,
  type PullRequestOperationError,
  type PullRequestRef,
  type PullRequestSummary,
  type ProjectId,
} from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export type PullRequestError = PullRequestUnavailableError | PullRequestOperationError;

export class PullRequestService extends Context.Service<
  PullRequestService,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly summary: (
      input: PullRequestRef,
      options?: {
        readonly recoverTransientFailure?: boolean;
        readonly bypassCache?: boolean;
      },
    ) => Effect.Effect<PullRequestSummary, PullRequestError>;
    readonly refreshAfterTurn: (
      projectId: ProjectId,
      options?: { readonly pushed?: boolean },
    ) => Effect.Effect<void>;
    readonly runAction: (
      input: PullRequestActionInput,
    ) => Effect.Effect<PullRequestSummary | undefined, PullRequestError>;
  }
>()("t3/pullRequest/PullRequestService") {}

const unsupported = new PullRequestUnavailableError({ reason: "provider-unsupported" });

export const layer = Layer.succeed(PullRequestService, {
  summary: () => Effect.fail(unsupported),
  refreshAfterTurn: () => Effect.void,
  runAction: () => Effect.fail(unsupported),
});
