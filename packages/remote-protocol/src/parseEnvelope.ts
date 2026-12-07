import type { Envelope } from "./Envelope.ts";

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const envelopeOf = (record: Record<string, unknown>): Envelope | null => {
  if (!isCount(record.stream)) return null;

  switch (record.t) {
    case "open":
      return typeof record.path === "string" && record.path.startsWith("/")
        ? { t: "open", stream: record.stream, path: record.path }
        : null;
    case "data":
      return typeof record.data === "string"
        ? { t: "data", stream: record.stream, data: record.data }
        : null;
    case "close":
      return typeof record.reason === "string"
        ? { t: "close", stream: record.stream, reason: record.reason }
        : { t: "close", stream: record.stream };
    default:
      return null;
  }
};

/** The envelope in a value, or null if it isn't one. */
export const parseEnvelope = (value: unknown): Envelope | null =>
  typeof value === "object" && value !== null
    ? envelopeOf(value as Record<string, unknown>)
    : null;
