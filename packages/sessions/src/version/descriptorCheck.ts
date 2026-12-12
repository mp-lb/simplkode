import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { apiCompatibility } from "./apiCompatibility.ts";
import { ServerDescriptor } from "./ServerDescriptor.ts";

const readDescriptor = Schema.decodeUnknownOption(
  Schema.fromJsonString(ServerDescriptor),
);

/**
 * Whether this client can talk to a computer, from its descriptor (the one
 * message on `SERVER_DESCRIPTOR_PATH`): ok, or which side to update. A
 * computer without one predates the fleet.
 */
export const descriptorCheck = (
  text: string | null,
): "ok" | "updateComputer" | "updateThisDevice" => {
  const descriptor = text === null ? Option.none() : readDescriptor(text);
  if (Option.isNone(descriptor)) return "updateComputer";
  const verdict = apiCompatibility(descriptor.value.apiVersion);
  return verdict === "compatible"
    ? "ok"
    : verdict === "updateServer"
      ? "updateComputer"
      : "updateThisDevice";
};
