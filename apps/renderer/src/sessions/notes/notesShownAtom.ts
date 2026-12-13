import { atomWithStorage } from "jotai/utils"

/** One preference for all chats on this device. */
export const notesShownAtom = atomWithStorage(
  "simplkode.notes.shown",
  true,
  undefined,
  {
    getOnInit: true,
  }
)
