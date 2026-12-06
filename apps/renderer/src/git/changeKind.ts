/** A file's change, from Git's two-letter code: its letter, word and colour. */
export type ChangeKind = {
  readonly letter: string
  readonly word: string
  readonly tone: string
}

const kinds: Record<string, Omit<ChangeKind, "letter">> = {
  M: { word: "modified", tone: "text-amber-600 dark:text-amber-400" },
  A: { word: "added", tone: "text-emerald-600 dark:text-emerald-400" },
  D: { word: "deleted", tone: "text-rose-600 dark:text-rose-400" },
  R: { word: "renamed", tone: "text-sky-600 dark:text-sky-400" },
  C: { word: "copied", tone: "text-sky-600 dark:text-sky-400" },
  U: { word: "conflict", tone: "text-destructive" },
  T: { word: "type changed", tone: "text-violet-600 dark:text-violet-400" },
}

export function changeKind(code: string): ChangeKind {
  if (code === "??")
    return {
      letter: "U",
      word: "untracked",
      tone: "text-emerald-600 dark:text-emerald-400",
    }

  const letter = code.trim()[0] ?? "?"
  const kind = kinds[letter]

  // U is untracked's, as in VS Code; a conflict shows as !.
  return kind
    ? { letter: letter === "U" ? "!" : letter, ...kind }
    : { letter, word: code.trim(), tone: "text-muted-foreground" }
}
