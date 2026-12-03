import type { ReactNode } from "react"
import { interpolate } from "./interpolate"
import { m, type MessageResolver } from "./messages"

/**
 * Stands in for `gt-react`, which ported feed files import: Simplcode is
 * English only, so messages render as written. Add gt-react's other exports
 * as ported files need them. The alias is in the renderer's Vite, Vitest and
 * TypeScript config.
 */
export function T({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

/** Marks a dynamic part of a `<T>` message; renders it as is. */
export function Var({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

/** Translates a string in place: its own text, with its values filled in. */
export function useGT(): MessageResolver {
  return m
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
