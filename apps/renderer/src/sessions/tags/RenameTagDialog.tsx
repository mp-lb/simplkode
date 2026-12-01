import { tagPattern } from "@mp-lb/simplcode-app"
import { useAtom, useSetAtom } from "jotai"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { renameTagAtom } from "./renameTagAtom"

const swap = (tags: ReadonlyArray<string>, from: string, to: string) => [
  ...new Set(tags.map((tag) => (tag === from ? to : tag))),
]

/**
 * Renames a tag on every chat that has it. A name another tag already has
 * merges the two. The tag filter follows the new name.
 */
export function RenameTagDialog() {
  const [tag, setTag] = useAtom(renameTagAtom)

  return (
    <Dialog
      open={tag !== null}
      onOpenChange={(open) => {
        if (!open) setTag(null)
      }}
    >
      <DialogContent className="sm:max-w-sm">
        {tag !== null ? (
          <RenameForm key={tag} tag={tag} onDone={() => setTag(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function RenameForm({ tag, onDone }: { tag: string; onDone: () => void }) {
  const connection = useSessionsConnection()
  const setTagFilter = useSetAtom(tagFilterAtom)
  const [name, setName] = useState(tag)
  const next = name.trim()
  const valid = tagPattern.test(next)

  const rename = () => {
    if (!valid || !connection) return

    if (next !== tag) {
      void callSessions(connection.app.renameTag({ from: tag, to: next }))
      setTagFilter((current) => ({
        ...current,
        included: swap(current.included, tag, next),
        excluded: swap(current.excluded, tag, next),
      }))
    }

    onDone()
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        rename()
      }}
    >
      <DialogHeader>
        <DialogTitle>Rename tag</DialogTitle>
        <DialogDescription>
          Renames “{tag}” on every chat that has it. If another tag already has
          the new name, they become one.
        </DialogDescription>
      </DialogHeader>
      <Input
        autoFocus
        aria-label="New name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onFocus={(event) => event.target.select()}
      />
      {next !== "" && !valid ? (
        <p className="text-xs text-destructive">
          Use only letters, numbers, hyphens and underscores.
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!valid}>
          Rename
        </Button>
      </DialogFooter>
    </form>
  )
}
