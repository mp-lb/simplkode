import { interpolate } from "./interpolate"
import { m, type MessageResolver } from "./messages"

/**
 * Stands in for `gt-i18n` and `gt-i18n/types`, which ported client-runtime
 * files import: Simplcode is English only, so messages resolve as written.
 * The aliases are in the renderer's Vite, Vitest and TypeScript config.
 */
export const msg = interpolate

export const mFallback = m

export type MFunctionType = MessageResolver
