import { BuildInfo } from "@mp-lb/simplkode-core";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { buildInfoArgument } from "./buildInfoArgument";

const decode = Schema.decodeUnknownOption(Schema.fromJsonString(BuildInfo));

/** Reads the build identity main passed to the renderer's command line. */
export const readBuildInfoArgument = (argv: readonly string[]): BuildInfo => {
  const value = argv
    .find((arg) => arg.startsWith(buildInfoArgument))
    ?.slice(buildInfoArgument.length);

  if (!value) return { kind: "release" };

  return decode(value).pipe(
    Option.getOrElse((): BuildInfo => ({ kind: "release" })),
  );
};
