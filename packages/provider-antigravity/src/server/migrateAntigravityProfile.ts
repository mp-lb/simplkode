import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/** Links the old private profile made to the user's real `~/.gemini`. */
const legacyLinks = [
  ["config", "skills"],
  ["config", "skills.json"],
  ["antigravity-cli", "skills"],
  ["AGENTS.md"],
  ["GEMINI.md"],
] as const;

/**
 * Instances used to run `agy` with a private GEMINI_HOME inside Simplcode's state. Moves that
 * profile's chats and sign-in (its `antigravity-acp` app data) into the instance's home, and
 * leaves a link behind so paths recorded inside the old conversations still resolve.
 */
export const migrateAntigravityProfile = Effect.fn("migrateAntigravityProfile")(function* (input: {
  readonly legacyProfile: string;
  readonly home: string;
}): Effect.fn.Return<void, never, FileSystem.FileSystem | Path.Path> {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const legacyAppData = path.join(input.legacyProfile, "antigravity-acp");
  const appData = path.join(input.home, "antigravity-acp");
  const isLink = (file: string) =>
    fs.readLink(file).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    );
  if (path.resolve(input.legacyProfile) === path.resolve(input.home)) return;
  yield* Effect.gen(function* () {
    if ((yield* isLink(legacyAppData)) || !(yield* fs.exists(legacyAppData))) return;
    if (yield* fs.exists(appData)) {
      yield* Effect.logWarning(
        "Antigravity's old private profile was not moved: the home already has Simplcode's app data.",
        { legacyAppData, appData },
      );
      return;
    }
    yield* fs.makeDirectory(input.home, { recursive: true });
    yield* fs.rename(legacyAppData, appData);
    // Windows refuses directory symlinks without elevation; the move itself is what matters.
    yield* fs
      .symlink(appData, legacyAppData)
      .pipe(
        Effect.catch((error) =>
          Effect.logWarning("Antigravity's old profile path was not linked to its home.", { error }),
        ),
      );
    for (const segments of legacyLinks) {
      const link = path.join(input.legacyProfile, ...segments);
      if (yield* isLink(link)) yield* fs.remove(link);
    }
    yield* fs.remove(path.join(input.legacyProfile, ".simplcode-rule-copies.json"), {
      force: true,
    });
    yield* Effect.logInfo("Moved Antigravity's chats and sign-in into its home.", { appData });
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Antigravity's old private profile could not be moved.", {
        legacyAppData,
        appData,
        error,
      }),
    ),
  );
});
