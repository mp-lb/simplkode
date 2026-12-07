import type { GitRepoResult, RepoId } from "@mp-lb/simplkode-app"
import { useEffect, useRef, useState } from "react"
import type { GitEntry } from "./GitEntry"
import { entryKey } from "./entryKey"
import { GitListRow } from "./GitListRow"

/**
 * The git list, driven by keyboard: ↑ and ↓ move between rows, Enter runs
 * the selected row's action, → and ← open and close a repo's details (one
 * at a time). It takes the focus whenever it's `active`.
 */
export function GitList({
  entries,
  busy,
  results,
  active,
  onRun,
}: {
  entries: ReadonlyArray<GitEntry>
  busy: ReadonlySet<RepoId>
  results: ReadonlyMap<RepoId, GitRepoResult>
  active: boolean
  onRun: (entry: GitEntry) => void
}) {
  const list = useRef<HTMLUListElement>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)

  const found = entries.findIndex((entry) => entryKey(entry) === selectedKey)
  const index = found === -1 ? 0 : found
  const selected = entries[index]

  useEffect(() => {
    if (active) list.current?.focus()
  }, [active])

  useEffect(() => {
    if (selected)
      document
        .getElementById(`git-row-${entryKey(selected)}`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selected])

  const move = (step: number) => {
    const next =
      entries[Math.min(Math.max(index + step, 0), entries.length - 1)]

    if (next) setSelectedKey(entryKey(next))
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => move(-entries.length),
      End: () => move(entries.length),
      Enter: () => {
        if (selected) onRun(selected)
      },
      ArrowRight: () => {
        if (selected?.kind === "repo") setOpenKey(entryKey(selected))
      },
      ArrowLeft: () => setOpenKey(null),
    }

    const handle = keys[event.key]
    if (!handle) return
    event.preventDefault()
    handle()
  }

  return (
    <ul
      ref={list}
      role="listbox"
      tabIndex={0}
      aria-label="Repos"
      aria-activedescendant={
        selected ? `git-row-${entryKey(selected)}` : undefined
      }
      className="max-h-[55vh] overflow-y-auto border outline-none focus-visible:ring-1 focus-visible:ring-ring/50"
      onKeyDown={onKeyDown}
    >
      {entries.map((entry, i) => {
        const key = entryKey(entry)

        return (
          <GitListRow
            key={key}
            id={`git-row-${key}`}
            entry={entry}
            selected={i === index}
            open={openKey === key}
            // The repos at work show it; a bulk row doesn't.
            busy={entry.kind === "repo" && busy.has(entry.status.repoId)}
            result={
              entry.kind === "repo"
                ? (results.get(entry.status.repoId) ?? null)
                : null
            }
            onSelect={() => setSelectedKey(key)}
            onToggle={() =>
              setOpenKey((current) => (current === key ? null : key))
            }
            onRun={() => {
              setSelectedKey(key)
              onRun(entry)
            }}
          />
        )
      })}
    </ul>
  )
}
