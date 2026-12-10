import type { Kickoffs } from "./kickoffContext"

/** Kick-offs with nothing running, for tests of screens that use them. */
export const idleKickoffs: Kickoffs = {
  jobs: new Map(),
  finished: [],
  clearFinished: () => {},
  kickOff: () => {},
  cancel: () => {},
  dismiss: () => {},
  watch: () => () => {},
}
