import type { DraftContent } from "@mp-lb/simplcode-app"

/**
 * Whether a draft holds nothing worth saving — mirrors the server's rule in
 * `makeDrafts.ts` so dismissing an inherited filter chip before typing
 * doesn't allocate a phantom draft id.
 */
export const isEmptyDraft = (content: DraftContent): boolean =>
  content.text.trim() === "" &&
  content.title === null &&
  content.attachments.length === 0 &&
  content.model === null &&
  content.access === null &&
  content.tags.length === 0 &&
  content.notes.trim() === "" &&
  !content.pinned &&
  content.repoIds.length === 0 &&
  content.schedule === null
