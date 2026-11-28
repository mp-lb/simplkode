import * as Effect from "effect/Effect";
import * as ManagedProjectFolders from "../../project/ManagedProjectFolders.ts";

/** The hidden project every session's thread belongs to. */
export const ensureScratchProject = Effect.flatMap(
  ManagedProjectFolders.ManagedProjectFolders,
  (folders) => folders.ensureScratchProject,
);
