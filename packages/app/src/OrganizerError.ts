import * as Schema from "effect/Schema";

/**
 * Why the organizer couldn't help, so the user fills the chat in themselves:
 * - `unavailable`: its model couldn't be asked, or its answer couldn't be read;
 * - `too_large`: everything it would need to know (repos, chats, tags) is
 *   more than its model's context window can take.
 */
export class OrganizerError extends Schema.TaggedError<OrganizerError>()(
  "OrganizerError",
  {
    reason: Schema.Literals(["unavailable", "too_large"]),
    message: Schema.String,
  },
) {}
