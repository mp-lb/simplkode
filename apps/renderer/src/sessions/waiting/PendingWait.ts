import type { LockName } from "@mp-lb/simplkode-app"

/**
 * Something the agent waits on before it carries on: its place in line for
 * a lock, or background work it started, with when it ends if that's known
 * (a timer).
 */
export type PendingWait =
  | {
      readonly kind: "lock"
      readonly id: string
      readonly lock: LockName
      readonly place: number
    }
  | {
      readonly kind: "work"
      readonly id: string
      readonly command: string
      readonly needsUserAction?: boolean | undefined
      readonly wakesAt: number | null
    }
