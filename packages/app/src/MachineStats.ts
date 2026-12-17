import * as Schema from "effect/Schema";

/**
 * How this machine is doing, for the toolbar: each figure is null when it
 * can't be read, and then isn't shown.
 */
export const MachineStats = Schema.Struct({
  agentMemory: Schema.optionalKey(
    Schema.Struct({
      usedBytes: Schema.NullOr(Schema.Number),
      enforcement: Schema.Literals([
        "unavailable",
        "failed",
        "hard-only",
        "active",
      ]),
      waiting: Schema.Number,
    }),
  ),
  /** How busy every CPU core is, together, from 0 to 100. */
  cpuPercent: Schema.NullOr(Schema.Number),
  /** Memory in use and in all, in bytes. */
  memory: Schema.NullOr(
    Schema.Struct({ usedBytes: Schema.Number, totalBytes: Schema.Number }),
  ),
  /**
   * The disk space chats take, in bytes: simplkode's data folder (its
   * worktrees aside) and what Claude keeps for its chats.
   */
  storageBytes: Schema.NullOr(Schema.Number),
});
export type MachineStats = typeof MachineStats.Type;
