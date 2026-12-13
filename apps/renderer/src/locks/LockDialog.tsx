import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useAtomValue } from "jotai"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { openChatAtom } from "../palette/openChatAtom"
import { useSessionList } from "../sessions/data/useSessionList"
import { useNow } from "../sessions/sidebar/useNow"
import { LockClaimRow } from "./LockClaimRow"
import { LockQueue } from "./LockQueue"
import { openLockAtom } from "./openLockAtom"
import { useLockCalls } from "./useLockCalls"
import { useLocks } from "./useLocks"

/**
 * One lock: what it guards, the chat holding it (which the user can
 * release, handing it to the next) and its queue, which the user orders.
 * A lock nobody holds or waits for can be deleted.
 */
export function LockDialog() {
  const [name, setName] = useAtom(openLockAtom)
  const lock = useLocks().find((candidate) => candidate.name === name)
  const sessions = useSessionList()
  const openChat = useAtomValue(openChatAtom)?.openChat ?? null
  const calls = useLockCalls()
  // Refreshed each minute, for how long ago each chat took the lock or joined the queue.
  const now = useNow((at) => at + 60_000)

  const titleOf = (id: SessionId) =>
    sessions.find((session) => session.id === id)?.title || "Untitled chat"

  const open = openChat
    ? (id: SessionId) => {
        setName(null)
        openChat(id)
      }
    : null

  return (
    <Dialog
      open={name !== null}
      onOpenChange={(next) => (!next ? setName(null) : null)}
    >
      <DialogContent size="md">
        {lock === undefined ? null : (
          <>
            <DialogHeader>
              <DialogTitle className="font-mono">{lock.name}</DialogTitle>
              <DialogDescription>{lock.description}</DialogDescription>
            </DialogHeader>
            <section className="flex flex-col gap-1.5">
              <h3 className="font-medium text-muted-foreground">Held by</h3>
              {lock.holder === null ? (
                <p className="text-muted-foreground">Nobody: it's free.</p>
              ) : (
                <div className="border px-2 py-1.5">
                  <LockClaimRow
                    claim={lock.holder}
                    title={titleOf(lock.holder.sessionId)}
                    now={now}
                    onOpen={
                      open && lock.holder
                        ? () => lock.holder && open(lock.holder.sessionId)
                        : null
                    }
                  >
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        lock.holder &&
                        calls.release(lock.name, lock.holder.sessionId)
                      }
                    >
                      {lock.queue.length > 0 ? "Release to next" : "Release"}
                    </Button>
                  </LockClaimRow>
                </div>
              )}
            </section>
            <section className="flex flex-col gap-1.5">
              <h3 className="font-medium text-muted-foreground">Up next</h3>
              <LockQueue
                lock={lock}
                now={now}
                titleOf={titleOf}
                openChat={open}
                onReorder={(order) => calls.reorder(lock.name, order)}
                onRemove={(id) => calls.release(lock.name, id)}
              />
            </section>
            {lock.holder === null && lock.queue.length === 0 ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    calls.remove(lock.name)
                    setName(null)
                  }}
                >
                  Delete lock
                </Button>
              </div>
            ) : null}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
