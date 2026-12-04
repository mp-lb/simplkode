/** Alphabetical order for names shown to the user, ignoring case. */
export const compareNames = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: "base" })
