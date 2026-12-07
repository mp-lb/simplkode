import type { Repo, RepoId } from "@mp-lb/simplcode-app"
import { useAtom } from "jotai"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import type { CallResult } from "../../server/callSessions"
import { useRepoActions } from "../useRepoActions"
import { CloneRepoRow } from "./CloneRepoRow"
import type { CloneState } from "./CloneState"
import { cloneReposDialogAtom } from "./cloneReposDialogAtom"
import { forEachLimited } from "./forEachLimited"

/** How many repos clone at once. */
const CLONES_AT_ONCE = 3

/**
 * Lists the repos missing from this machine (`missingRepos`), all picked,
 * and clones the picked ones into their local paths, a few at a time,
 * showing how each went.
 */
export function CloneReposDialog() {
  const [open, setOpen] = useAtom(cloneReposDialogAtom)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="sm">
        {open ? <CloneRepos onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function CloneRepos({ onDone }: { onDone: () => void }) {
  const actions = useRepoActions()

  const [missing, setMissing] = useState<CallResult<
    ReadonlyArray<Repo>
  > | null>(null)

  const [picked, setPicked] = useState<ReadonlySet<RepoId>>(new Set())

  const [states, setStates] = useState<ReadonlyMap<RepoId, CloneState>>(
    new Map()
  )

  const [cloning, setCloning] = useState(false)

  useEffect(() => {
    void actions.missing().then((result) => {
      setMissing(result)
      if (result.ok) setPicked(new Set(result.value.map((repo) => repo.id)))
    })
  }, [actions])

  const repos = missing?.ok ? missing.value : []
  const allPicked = repos.length > 0 && picked.size === repos.length

  const finished =
    states.size > 0 &&
    [...states.values()].every(
      (state) => state.kind === "done" || state.kind === "failed"
    )

  const remaining = repos.filter(
    (repo) => picked.has(repo.id) && states.get(repo.id)?.kind !== "done"
  )

  const setState = (id: RepoId, state: CloneState) =>
    setStates((current) => new Map(current).set(id, state))

  const cloneAll = async () => {
    const chosen = remaining
    setCloning(true)
    for (const repo of chosen) setState(repo.id, { kind: "waiting" })
    await forEachLimited(chosen, CLONES_AT_ONCE, async (repo) => {
      setState(repo.id, { kind: "cloning" })
      const result = await actions.clone(repo.id)
      setState(
        repo.id,
        result.ok
          ? { kind: "done" }
          : { kind: "failed", message: result.message }
      )
    })

    setCloning(false)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void cloneAll()
      }}
    >
      <DialogHeader>
        <DialogTitle>Git clone</DialogTitle>
        <DialogDescription>
          Clones repos that aren't on this machine yet into their local paths.
        </DialogDescription>
      </DialogHeader>
      {missing === null ? (
        <p className="text-muted-foreground">Looking for missing repos…</p>
      ) : !missing.ok ? (
        <p role="alert" className="text-destructive">
          {missing.message}
        </p>
      ) : repos.length === 0 ? (
        <p className="text-muted-foreground">
          Every repo is already on this machine.
        </p>
      ) : (
        <>
          <Label className="w-fit cursor-pointer">
            <Checkbox
              checked={allPicked}
              disabled={cloning}
              onCheckedChange={(next) =>
                setPicked(new Set(next ? repos.map((repo) => repo.id) : []))
              }
            />
            Select all ({repos.length})
          </Label>
          <ul className="flex max-h-80 flex-col gap-3 overflow-y-auto">
            {repos.map((repo) => (
              <CloneRepoRow
                key={repo.id}
                repo={repo}
                checked={picked.has(repo.id)}
                state={states.get(repo.id)}
                disabled={cloning}
                onChange={(next) =>
                  setPicked((current) => {
                    const updated = new Set(current)
                    if (next) updated.add(repo.id)
                    else updated.delete(repo.id)
                    return updated
                  })
                }
              />
            ))}
          </ul>
        </>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {finished ? "Close" : "Cancel"}
        </Button>
        <Button type="submit" disabled={cloning || remaining.length === 0}>
          {cloning
            ? "Cloning…"
            : finished && remaining.length > 0
              ? "Retry failed"
              : `Clone${remaining.length > 0 ? ` ${remaining.length}` : ""}`}
        </Button>
      </DialogFooter>
    </form>
  )
}
