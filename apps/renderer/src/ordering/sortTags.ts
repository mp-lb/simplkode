import { compareNames } from "./compareNames"

/** `tags` in the order the app shows them: alphabetical, ignoring case. */
export const sortTags = (tags: ReadonlyArray<string>): string[] =>
  [...tags].sort(compareNames)
