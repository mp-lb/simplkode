import type { SectionId } from "./SectionId"

/** A sidebar section as the selection sees it. */
export type ListedSection = {
  readonly id: SectionId
  /** Its rows' ids, in order. */
  readonly rows: ReadonlyArray<string>
  readonly open: boolean
}
