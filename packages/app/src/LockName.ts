import * as Schema from "effect/Schema";

/**
 * A lock's name, which is also how agents and skills refer to it: a short
 * lowercase slug such as `fleet-changes`.
 */
export const LockName = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(64),
);
export type LockName = typeof LockName.Type;
