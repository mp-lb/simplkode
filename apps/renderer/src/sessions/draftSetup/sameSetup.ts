import type { DraftSetup } from "./DraftSetup"

/** Whether two setups say the same thing. */
export const sameSetup = (a: DraftSetup, b: DraftSetup) =>
  JSON.stringify(a) === JSON.stringify(b)
