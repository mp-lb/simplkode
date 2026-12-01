import type { ReactNode } from "react"
import { interpolate } from "./interpolate"

/**
 * Stands in for `gt-react`, which ported feed files import: Simplcode is
 * English only, so messages render as written. Add gt-react's other exports
 * (useGT, useMessages) as ported files need them. The alias is in the renderer's
 * Vite and TypeScript config.
 */
export function T({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

export const msg = interpolate
