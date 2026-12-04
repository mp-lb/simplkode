import { atom } from "jotai"

/** The tag being deleted, if any. */
export const deleteTagAtom = atom<string | null>(null)
