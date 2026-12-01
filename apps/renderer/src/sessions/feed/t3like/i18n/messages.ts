// Stub of T3 Code's apps/web/src/i18n/messages.ts: Simplcode is English only,
// so a message (already filled in by the gt-react stand-in) resolves to itself.
export type MessageResolver = (message: string) => string

export const m: MessageResolver = (message) => message
