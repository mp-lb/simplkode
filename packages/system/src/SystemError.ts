import * as Schema from "effect/Schema";

/**
 * Why something on this machine couldn't be done:
 * - `unsupported_platform`: simplkode doesn't know how to do it on this OS;
 * - `not_found`: a program it needs isn't installed, or isn't on the PATH;
 * - `timed_out`: it ran too long and was stopped;
 * - `failed`: it ran and failed (`message` says how).
 */
export class SystemError extends Schema.TaggedError<SystemError>()(
  "SystemError",
  {
    reason: Schema.Literals([
      "unsupported_platform",
      "not_found",
      "timed_out",
      "failed",
    ]),
    message: Schema.String,
  },
) {}
