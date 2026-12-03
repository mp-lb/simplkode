import type { ReactNode } from "react"
import { interpolate } from "./interpolate"
import { m, type MessageResolver } from "./messages"

/**
 * Stands in for `gt-react`, which ported feed files import: Simplcode is
 * English only, so messages render as written. Add gt-react's other exports
 * (useGT) as ported files need them. The alias is in the renderer's Vite,
 * Vitest and TypeScript config.
 */
export function T({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

export const msg = interpolate

/** The one locale; T3 keys caches on it. */
export function useLocale(): string {
  return "en"
}

/** Resolves `msg()` strings; stable, unlike gt-react's without a provider. */
export function useMessages(): MessageResolver {
  return m
}
