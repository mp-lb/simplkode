import { atom } from "jotai"
import type { GitScope } from "./GitScope"

/** The repos the git dialog lists, or null while it's closed. */
export const gitDialogAtom = atom<GitScope | null>(null)
