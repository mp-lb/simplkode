import { SessionError } from "@mp-lb/simplkode-sessions";

/** A SessionError for an engine failure the client caused or can retry. */
export const rejected = (error: unknown) =>
  new SessionError({
    reason: "rejected",
    message:
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string"
        ? error.message
        : String(error),
  });
