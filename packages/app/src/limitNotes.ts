import { NOTES_MAX_LENGTH } from "./SessionLabels.ts";

/**
 * Notes as stored: blank notes are none, and anything past the limit is cut
 * off, so no path can save more than `NOTES_MAX_LENGTH` characters.
 */
export const limitNotes = (notes: string): string =>
  notes.trim() === "" ? "" : notes.slice(0, NOTES_MAX_LENGTH);
