import type { DraftContent } from "@mp-lb/simplkode-app";

/** A new chat's draft with nothing set but its prompt. */
export const blankDraft = (prompt: string): DraftContent => ({
  sessionId: null,
  title: null,
  text: prompt,
  attachments: [],
  model: null,
  access: null,
  tags: [],
  notes: "",
  pinned: false,
  repoIds: [],
  worktrees: false,
  userSet: [],
  schedule: null,
});
