// @effect-diagnostics nodeBuiltinImport:off
import * as NodeOs from "node:os";
import * as NodePath from "node:path";

import {
  SessionError,
  type ProviderCommands,
  type ProviderId,
} from "@mp-lb/simplkode-sessions";
import { expandHomePath } from "@mp-lb/simplkode-provider-core/server/pathExpansion";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";
import { toInstanceId } from "../translate/providerIds.ts";
import { toSkills } from "../translate/toSkills.ts";
import { toSlashCommands } from "../translate/toSlashCommands.ts";

const resolveFolder = (folder: string) => {
  const expanded = expandHomePath(folder, NodeOs.homedir());
  return NodePath.isAbsolute(expanded)
    ? Effect.succeed(expanded)
    : Effect.fail(
        new SessionError({
          reason: "rejected",
          message: `Folders must be absolute paths or under ~/: ${folder}`,
        }),
      );
};

/**
 * Returns user-invocable skills and slash commands for `provider`, combining
 * machine-wide entries with any discovered inside `folders`.
 */
export const providerCommands = (
  deps: SessionsDeps,
  input: {
    readonly provider: ProviderId;
    readonly folders?: ReadonlyArray<string> | undefined;
  },
): Effect.Effect<ProviderCommands, SessionError> =>
  Effect.gen(function* () {
    const folders = yield* Effect.forEach(
      [...new Set(input.folders ?? [])],
      resolveFolder,
    );
    const instanceId = toInstanceId(input.provider);
    // Providers like Antigravity only scan user skills inside snapshotForCwd, so
    // probe a neutral folder when no chat folders were passed.
    const probeFolders = folders.length > 0 ? folders : [NodeOs.tmpdir()];

    yield* Effect.forEach(
      probeFolders,
      (cwd) =>
        deps.engine
          .refreshWorkspaceSnapshot({ instanceId, cwd })
          .pipe(Effect.ignore),
      { concurrency: 4, discard: true },
    );
    const snapshots = yield* deps.engine.providers;

    const serverProvider = snapshots.find(
      (candidate) => candidate.instanceId === instanceId,
    );
    if (!serverProvider) return { skills: [], slashCommands: [] };

    const folderSnapshots = probeFolders.flatMap((cwd) => {
      const match = serverProvider.workspaceSnapshots?.find(
        (snapshot) => snapshot.cwd === cwd,
      );
      return match ? [match] : [];
    });

    return {
      skills: toSkills([
        ...(serverProvider.skills ?? []),
        ...folderSnapshots.flatMap((snapshot) => snapshot.skills ?? []),
      ]),
      slashCommands: toSlashCommands([
        ...(serverProvider.slashCommands ?? []),
        ...folderSnapshots.flatMap((snapshot) => snapshot.slashCommands ?? []),
      ]),
    };
  });
