import * as Schema from "effect/Schema";

const ReleaseBuildInfo = Schema.Struct({ kind: Schema.Literal("release") });

const DevBuildInfo = Schema.Struct({
  kind: Schema.Literal("dev"),
  instance: Schema.NonEmptyString,
  branch: Schema.NullOr(Schema.NonEmptyString),
});

/**
 * Identifies which copy of simplkode a window belongs to: an installed release,
 * or a development build started by Zap from a checkout.
 */
export const BuildInfo = Schema.Union([ReleaseBuildInfo, DevBuildInfo]);

export type BuildInfo = typeof BuildInfo.Type;
export type DevBuildInfo = typeof DevBuildInfo.Type;
