import type { ComputerVersion } from "./ComputerState.ts";

/**
 * How a device decides whether it can talk to a computer: given what the
 * computer's descriptor stream answered (null if it closed without an
 * answer), ok with what the computer runs, or which side to update.
 */
export type VersionCheck = (descriptor: string | null) =>
  | { readonly status: "ok"; readonly version: ComputerVersion }
  | {
      readonly status: "needsUpdate";
      readonly update: "computer" | "thisDevice";
    };
