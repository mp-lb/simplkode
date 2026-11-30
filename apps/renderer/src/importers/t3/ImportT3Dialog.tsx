import type { T3Chat } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useAtom, useAtomValue } from "jotai"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useProviders } from "../../sessions/data/useProviders"
import { lastModelAtom } from "../../sessions/model/lastModelAtom"
import { resolveDraftModel } from "../../sessions/model/resolveDraftModel"
import { toModelOptions } from "../../sessions/model/toModelOptions"
import { openDialogAtom } from "../../toolbar/openDialogAtom"
import { useT3Chats } from "./useT3Chats"

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
})

/**
 * Picks chats from T3 Code and imports each as a new chat. Only the Claude
 * conversation comes across; T3's own labels (snooze, archive, project) don't.
 */
export function ImportT3Dialog({
  onImported,
}: {
  onImported: (id: SessionId) => void
}) {
  const [openDialog, setOpenDialog] = useAtom(openDialogAtom)
  const open = openDialog === "importT3"
  const connection = useSessionsConnection()
  const chats = useT3Chats(open)
  const providers = useProviders()
  const lastModel = useAtomValue(lastModelAtom)

  const model = resolveDraftModel(
    toModelOptions(providers ?? []).filter(
      (option) => option.choice.provider === "claude"
    ),
    lastModel
  )

  const [filter, setFilter] = useState("")
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const importing = progress !== null

  const shown = (chats ?? []).filter((chat) =>
    `${chat.title} ${chat.project ?? ""}`
      .toLowerCase()
      .includes(filter.trim().toLowerCase())
  )

  const close = () => {
    setOpenDialog(null)
    setFilter("")
    setPicked(new Set())
    setError(null)
  }

  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current)

      if (next.has(id)) next.delete(id)
      else next.add(id)

      return next
    })

  const importPicked = async () => {
    if (!connection || !model || !chats) return

    // Oldest first, so the newest T3 chat ends up at the top of the list.
    const queue = chats.filter((chat) => picked.has(chat.id)).reverse()
    let last: SessionId | null = null

    setError(null)

    for (const [index, chat] of queue.entries()) {
      setProgress(`Importing ${index + 1} of ${queue.length}…`)

      const result = await callSessions(
        connection.client.import({
          transcript: chat.transcript,
          model,
          title: chat.title.trim() || undefined,
        })
      )

      if (!result.ok) {
        setError(`"${chat.title}" didn't import: ${result.message}`)
        setPicked((current) => {
          const next = new Set(current)

          for (const done of queue.slice(0, index)) next.delete(done.id)

          return next
        })

        setProgress(null)

        return
      }

      // Importing a chat again replaces the earlier copy, which is archived.
      await callSessions(
        connection.app.recordImport({ id: result.value, source: chat.source })
      )

      last = result.value
    }

    setProgress(null)
    close()
    if (last) onImported(last)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpenDialog("importT3")
        else if (!importing) close()
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import from T3 Code</DialogTitle>
          <DialogDescription>
            Each chat you pick becomes a new chat here that carries on the same
            Claude conversation. Earlier messages show as plain text. T3 Code
            isn't changed. Importing a chat again replaces the earlier copy,
            which is archived. A chat still working in T3 comes across as it is
            now, so import it once it's done.
          </DialogDescription>
        </DialogHeader>
        <Input
          placeholder="Filter chats"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          disabled={!chats || chats.length === 0}
        />
        <ScrollArea className="-mx-1" viewportClassName="max-h-80">
          {chats === null ? (
            <p className="px-1 py-2 text-muted-foreground">
              Looking for chats…
            </p>
          ) : chats.length === 0 ? (
            <p className="px-1 py-2 text-muted-foreground">
              No T3 Code chats with a Claude conversation were found.
            </p>
          ) : (
            shown.map((chat) => (
              <ChatRow
                key={chat.id}
                chat={chat}
                checked={picked.has(chat.id)}
                disabled={importing}
                onToggle={() => toggle(chat.id)}
              />
            ))
          )}
        </ScrollArea>
        {error ? <p className="text-destructive">{error}</p> : null}
        {!model && providers ? (
          <p className="text-destructive">
            Claude isn't ready, so nothing can be imported yet.
          </p>
        ) : null}
        <DialogFooter>
          <span className="mr-auto self-center text-muted-foreground">
            {progress ?? `${picked.size} selected`}
          </span>
          <Button variant="outline" onClick={close} disabled={importing}>
            Cancel
          </Button>
          <Button
            onClick={importPicked}
            disabled={picked.size === 0 || !model || importing}
          >
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ChatRow({
  chat,
  checked,
  disabled,
  onToggle,
}: {
  chat: T3Chat
  checked: boolean
  disabled: boolean
  onToggle: () => void
}) {
  const details = [
    chat.project,
    dateFormat.format(new Date(chat.updatedAt)),
    chat.imported ? "Imported" : null,
    chat.archived ? "Archived" : null,
    chat.working ? "Still working in T3" : null,
  ].filter((detail) => detail !== null)

  return (
    <label className="flex cursor-pointer items-start gap-2 px-1 py-1.5 hover:bg-muted">
      <input
        type="checkbox"
        className="mt-0.5 accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={onToggle}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{chat.title || "Untitled"}</span>
        <span className="text-muted-foreground">{details.join(" · ")}</span>
      </span>
    </label>
  )
}
