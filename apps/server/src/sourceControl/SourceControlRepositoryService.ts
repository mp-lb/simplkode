// Stub for T3 Code's apps/server/src/sourceControl/SourceControlRepositoryService.ts.
// Simplcode doesn't clone repositories from source control hosts; every
// clone fails. Grow this only as ported code needs more of the upstream
// interface.
import {
  SourceControlProviderKind,
  SourceControlRepositoryError,
  type SourceControlCloneRepositoryInput,
  type SourceControlCloneRepositoryResult,
  type SourceControlRepositoryInfo,
} from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import type { GitCloneProgressLine } from "../project/gitCloneProgress.ts";

export interface SourceControlPreparedClone {
  readonly destinationPath: string;
  readonly remoteUrl: string;
  readonly cloneUrl: string;
  readonly repository: SourceControlRepositoryInfo | null;
}

export interface SourceControlCloneOptions {
  readonly onProgress?: (line: GitCloneProgressLine) => Effect.Effect<void>;
  /** Overrides the default clone budget; `null` disables the deadline. */
  readonly timeoutMs?: number | null;
}

export class SourceControlRepositoryService extends Context.Service<
  SourceControlRepositoryService,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly prepareClone: (
      input: SourceControlCloneRepositoryInput,
    ) => Effect.Effect<SourceControlPreparedClone, SourceControlRepositoryError>;
    readonly cloneRepository: (
      input: SourceControlCloneRepositoryInput,
      options?: SourceControlCloneOptions,
    ) => Effect.Effect<SourceControlCloneRepositoryResult, SourceControlRepositoryError>;
    readonly discardClone: (
      destinationPath: string,
    ) => Effect.Effect<void, SourceControlRepositoryError>;
  }
>()("t3/sourceControl/SourceControlRepositoryService") {}

const unsupported = (operation: string) =>
  new SourceControlRepositoryError({
    provider: SourceControlProviderKind.make("unknown"),
    operation,
    detail: "Simplcode doesn't clone repositories.",
  });

export const layer = Layer.succeed(SourceControlRepositoryService, {
  prepareClone: () => Effect.fail(unsupported("prepareClone")),
  cloneRepository: () => Effect.fail(unsupported("cloneRepository")),
  discardClone: () => Effect.void,
});
