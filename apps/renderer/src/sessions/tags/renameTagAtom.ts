import { atom } from "jotai"

/** The tag being renamed, if any. */
export const renameTagAtom = atom<string | null>(null)
