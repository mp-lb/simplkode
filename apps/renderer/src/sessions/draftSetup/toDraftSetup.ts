import type { Draft } from "@mp-lb/simplkode-app"
import type { DraftSetup } from "./DraftSetup"

/** A saved draft's setup, or a blank one for a new chat. */
export const toDraftSetup = (saved: Draft | undefined): DraftSetup => ({
  label: saved?.title ?? null,
  tags: saved?.tags ?? [],
  repoIds: saved?.repoIds ?? [],
  worktrees: saved?.worktrees ?? false,
  model: saved?.model ?? null,
  notes: saved?.notes ?? "",
  userSet: saved?.userSet ?? [],
})
