import type { QuickChatId } from "@mp-lb/simplcode-app"
import { atom } from "jotai"

/** The open quick chat, or null for a new one. */
export const selectedQuickChatAtom = atom<QuickChatId | null>(null)
