import type { Checkpoint } from "@mp-lb/simplkode-contracts"

// Modified from T3 Code: only finding where a rewind goes. simplkode has no
// repository scopes and no file snapshots, so every checkpoint pins a
// conversation position only (T3's `conversationOnly`). The checkpoint
// summaries (changed files, repositories) are cut.

export function findRevertCheckpoint(
  projection: { readonly checkpoints: ReadonlyArray<Checkpoint> } | null | undefined,
  turnCount: number | undefined,
) {
  if (projection == null || turnCount === undefined) return undefined
  return projection.checkpoints.findLast(
    (checkpoint) =>
      checkpoint.status !== "stale" &&
      (checkpoint.appRunOrdinal === turnCount ||
        (checkpoint.appRunOrdinal === null && checkpoint.ordinalWithinScope === turnCount)),
  )
}
