import * as Schema from "effect/Schema";

/** The app's settings that the server needs too, not just this window. */
export const AppSettings = Schema.Struct({
  /**
   * The folder repos live in, such as `~/Work`, or null until it's set. A
   * new repo is checked out at `<folder>/<slug>` unless it says otherwise.
   */
  reposFolder: Schema.NullOr(Schema.NonEmptyString),
});
export type AppSettings = typeof AppSettings.Type;
