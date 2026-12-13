import type { SectionAction } from "./SectionAction"
import type { SectionId } from "./SectionId"

/**
 * What a section heading's menu offers, in order. Drafts, scheduled drafts,
 * cleanups and Needs attention have none.
 */
export function sectionActions(id: SectionId): ReadonlyArray<SectionAction> {
  switch (id) {
    case "pinned":
      return ["unpin_all", "archive_all"]
    case "working":
    case "waiting":
      return ["stop_all", "archive_all"]
    case "quickChats":
    case "idle":
    case "snoozed":
      return ["archive_all"]
    case "archived":
      return ["delete_archived"]
    case "attention":
    case "drafts":
    case "scheduled":
    case "cleanup":
      return []
  }
}
