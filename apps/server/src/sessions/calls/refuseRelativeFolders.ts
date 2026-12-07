// @effect-diagnostics nodeBuiltinImport:off
import * as NodePath from "node:path";

import { SessionError } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";

/** A session's folders must be absolute: they mean nothing relative to its own folder, which clients never see. */
export const refuseRelativeFolders = (
  folders: ReadonlyArray<string> | undefined,
) => {
  const relative = (folders ?? []).find(
    (folder) => !NodePath.isAbsolute(folder),
  );
  return relative === undefined
    ? Effect.void
    : Effect.fail(
        new SessionError({
          reason: "rejected",
          message: `A session's folders must be absolute paths: ${relative}`,
        }),
      );
};
