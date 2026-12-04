import { atom } from "jotai"
import type { ShortcutId } from "./shortcuts"

/**
 * What each shortcut does, while something on screen handles it: the
 * command palette runs these. `useShortcut` keeps it up to date.
 */
export const commandsAtom = atom<ReadonlyMap<ShortcutId, () => void>>(new Map())
