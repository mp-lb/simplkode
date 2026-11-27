/** Shows a tool's free-form output as text; null when there is none. */
export const describeValue = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return value.length > 0 ? value : null;
  return JSON.stringify(value, null, 2);
};
