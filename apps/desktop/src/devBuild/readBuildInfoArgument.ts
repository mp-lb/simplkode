import { buildInfoSchema, type BuildInfo } from "@mp-lb/simplcode-core";
import { buildInfoArgument } from "./buildInfoArgument";

/** Reads the build identity main passed to the renderer's command line. */
export const readBuildInfoArgument = (argv: readonly string[]): BuildInfo => {
  const value = argv
    .find((arg) => arg.startsWith(buildInfoArgument))
    ?.slice(buildInfoArgument.length);

  if (!value) return { kind: "release" };

  try {
    return buildInfoSchema.parse(JSON.parse(value));
  } catch {
    return { kind: "release" };
  }
};
