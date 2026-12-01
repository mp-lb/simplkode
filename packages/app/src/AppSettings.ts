import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** Where repos live until the user picks somewhere else. `~` is the home folder on every OS. */
export const DEFAULT_REPOS_FOLDER = "~/Work";

/** The app's settings that the server needs too, not just this window. */
export const AppSettings = Schema.Struct({
  /**
   * The folder repos live in, such as `~/Work`, where `~` is the home
   * folder. It may not exist yet. A new repo is checked out at
   * `<folder>/<slug>` unless it says otherwise.
   */
  reposFolder: Schema.NonEmptyString.pipe(
    Schema.withDecodingDefault(Effect.succeed(DEFAULT_REPOS_FOLDER)),
  ),
});
export type AppSettings = typeof AppSettings.Type;
