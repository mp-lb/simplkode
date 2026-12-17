import { MemoryLimits } from "./MemoryLimits.ts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { DEFAULT_ORGANIZER_INSTRUCTIONS } from "./defaultOrganizerInstructions.ts";
import {
  DEFAULT_INTEGRATION_SETTINGS,
  IntegrationSettings,
} from "./IntegrationSettings.ts";

/** Where repos live until the user picks somewhere else. `~` is the home folder on every OS. */
export const DEFAULT_REPOS_FOLDER = "~/Work";

/** How long the organizer's instructions may be. */
export const ORGANIZER_INSTRUCTIONS_MAX_LENGTH = 4000;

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
  /**
   * The folder the app keeps worktrees in, as `<folder>/<repo slug>/<name>`.
   * It defaults to `worktrees` in the app's data folder (`~/Documents/simplkode`,
   * or `simplkode dev` for a dev build); the server fills that in.
   */
  worktreesFolder: Schema.NonEmptyString,
  memoryLimits: Schema.optionalKey(MemoryLimits),
  /**
   * How the organizer should label and tag new sessions, in the user's own
   * words; blank leaves it to the organizer's own judgement.
   */
  organizerInstructions: Schema.String.check(
    Schema.isMaxLength(ORGANIZER_INSTRUCTIONS_MAX_LENGTH),
  ).pipe(
    Schema.withDecodingDefault(Effect.succeed(DEFAULT_ORGANIZER_INSTRUCTIONS)),
  ),
  /** Optional integrations that the user explicitly turns on. */
  integrations: IntegrationSettings.pipe(
    Schema.withDecodingDefault(Effect.succeed(DEFAULT_INTEGRATION_SETTINGS)),
  ),
});
export type AppSettings = typeof AppSettings.Type;
