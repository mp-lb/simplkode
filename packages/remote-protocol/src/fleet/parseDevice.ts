import type { Device } from "./Device.ts";

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

/** The device in a value (from a hello), or null if it isn't one. */
export const parseDevice = (value: unknown): Device | null => {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    !isText(record.id, 64) ||
    !isText(record.name, 100) ||
    typeof record.serves !== "boolean" ||
    !isText(record.key, 512)
  )
    return null;
  return {
    id: record.id,
    name: record.name,
    serves: record.serves,
    key: record.key,
  };
};
