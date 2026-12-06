/** A file's change as a word, from Git's two-letter code. */
export function describeChange(code: string): string {
  if (code === "??") return "new"
  const letter = code.trim()[0]

  const words: Record<string, string> = {
    M: "modified",
    A: "added",
    D: "deleted",
    R: "renamed",
    C: "copied",
    U: "conflict",
    T: "type changed",
  }

  return (letter && words[letter]) ?? code.trim()
}
