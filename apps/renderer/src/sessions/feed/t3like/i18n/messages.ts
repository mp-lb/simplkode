import { interpolate } from "./interpolate"

// Stub of T3 Code's apps/web/src/i18n/messages.ts: simplkode is English only,
// so a message resolves to its own text with its values filled in.
export type MessageResolver = (
  message: string,
  values?: Record<string, unknown>
) => string

export const m: MessageResolver = interpolate
