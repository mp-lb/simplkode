import type { DraftContent } from "@mp-lb/simplkode-app"

/**
 * Whether a new chat holds enough to become a draft: something the user
 * wrote or did to it (its message, label, attachments, notes, a pin or a
 * schedule). Its setup alone isn't: the model and access, and tags and repos,
 * which can be inherited from the filters or come with switching to a quick
 * chat. So opening new chats, or switching one to a quick chat, leaves no
 * drafts behind.
 */
export const startsDraft = (content: DraftContent): boolean =>
  content.text.trim() !== "" ||
  content.title !== null ||
  content.attachments.length > 0 ||
  content.notes.trim() !== "" ||
  content.pinned ||
  content.schedule !== null
