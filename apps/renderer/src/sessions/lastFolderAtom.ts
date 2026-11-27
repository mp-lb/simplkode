import { atomWithStorage } from "jotai/utils"

/** The folder the last new session ran in, offered for the next one. */
export const lastFolderAtom = atomWithStorage<string | null>(
  "simplcode:last-folder",
  null,
  undefined,
  { getOnInit: true }
)
