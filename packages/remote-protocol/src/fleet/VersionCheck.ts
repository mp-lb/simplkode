/**
 * How a device decides whether it can talk to a computer: given what the
 * computer's descriptor stream answered (null if it closed without an
 * answer), whether they agree, or which side to update.
 */
export type VersionCheck = (
  descriptor: string | null,
) => "ok" | "updateComputer" | "updateThisDevice";
