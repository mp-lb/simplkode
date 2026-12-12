import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { apiCompatibility } from "./apiCompatibility.ts";
import { ServerDescriptor } from "./ServerDescriptor.ts";

const readDescriptor = Schema.decodeUnknownOption(
  Schema.fromJsonString(ServerDescriptor),
);

/**
 * Whether this client can talk to a computer, from its descriptor (the one
 * message on `SERVER_DESCRIPTOR_PATH`): ok, with the computer's version and
 * capabilities, or which side to update. A computer without one predates
 * the fleet.
 */
export const descriptorCheck = (text: string | null) => {
  const descriptor = text === null ? Option.none() : readDescriptor(text);
  if (Option.isNone(descriptor))
    return { status: "needsUpdate", update: "computer" } as const;
  const verdict = apiCompatibility(descriptor.value);
  if (verdict !== "compatible")
    return {
      status: "needsUpdate",
      update: verdict === "updateServer" ? "computer" : "thisDevice",
    } as const;
  return {
    status: "ok",
    version: {
      appVersion: descriptor.value.appVersion,
      capabilities: descriptor.value.capabilities ?? [],
    },
  } as const;
};
