// Stub for T3 Code's apps/server/src/checkpointing/CheckpointStore.ts.
// T3 snapshots each turn's work with git. Simplcode doesn't integrate with
// git, so no folder can take checkpoints and the engine skips them; the calls
// that would read or write one throw SimplcodeUnsupportedError.
import type { CheckpointRef } from "@mp-lb/simplcode-contracts";
import {
  partlyUnsupported,
  type UnsupportedMembers,
} from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export interface CaptureCheckpointInput {
  readonly cwd: string;
  readonly checkpointRef: CheckpointRef;
  readonly previousCheckpointRef?: CheckpointRef;
  readonly excludePaths?: ReadonlyArray<string>;
}

export interface RestoreCheckpointInput {
  readonly cwd: string;
  readonly checkpointRef: CheckpointRef;
  readonly fallbackToHead?: boolean;
  readonly excludePaths?: ReadonlyArray<string>;
}

/** The commits a checkpoint spans; never produced here. */
export interface CheckpointRange {
  readonly from: string;
  readonly to: string;
  readonly fromCapturedAt: string;
  readonly startHead: string;
  readonly endHead: string;
  readonly unchanged: boolean;
}

const members = {
  isGitRepository: (_cwd: string): Effect.Effect<boolean> => Effect.succeed(false),
};

type Refused =
  | "copyCheckpointRef"
  | "captureCheckpoint" | "captureHeadCheckpoint" | "deleteCheckpointRefs" | "diffCheckpoints" | "hasCheckpointRef" | "listAuthoredPaths" | "resolveCleanHead" | "restoreCheckpoint";

export class CheckpointStore extends Context.Service<
  CheckpointStore,
  typeof members & UnsupportedMembers<Refused>
>()("t3/checkpointing/CheckpointStore") {}

export const layer = Layer.succeed(
  CheckpointStore,
  partlyUnsupported<typeof members, Refused>("apps/server/src/checkpointing/CheckpointStore.ts", "CheckpointStore", members),
);
