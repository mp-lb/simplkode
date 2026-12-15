import type { SessionId } from "@mp-lb/simplkode-sessions"
import { atom } from "jotai"

export const notesEditorAtom = atom<SessionId | null>(null)
