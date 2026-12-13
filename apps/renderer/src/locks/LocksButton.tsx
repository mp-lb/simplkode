import { useSetAtom } from "jotai"
import { Lock as LockIcon } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useSessionList } from "../sessions/data/useSessionList"
import { openLockAtom } from "./openLockAtom"
import { useLocks } from "./useLocks"

/**
 * The toolbar's locks: an icon, with how many are held while any are. It
 * opens a popover listing every lock, its holder and its queue; clicking
 * one opens it, to release it or reorder its queue.
 */
export function LocksButton() {
  const [open, setOpen] = useState(false)
  const locks = useLocks()
  const sessions = useSessionList()
  const openLock = useSetAtom(openLockAtom)
  const held = locks.filter((lock) => lock.holder !== null).length

  const titleOf = (id: string) =>
    sessions.find((session) => session.id === id)?.title || "Untitled chat"

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            size="xs"
            variant="ghost"
            aria-label="Locks"
            className="[-webkit-app-region:no-drag]"
          />
        }
      >
        <LockIcon />
        {held > 0 ? `${held} held` : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-3 py-2 text-sm font-medium">Locks</div>
        {locks.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No locks yet. Agents make them when only one should change something
            at a time.
          </p>
        ) : (
          <ul className="flex max-h-96 flex-col divide-y overflow-y-auto">
            {locks.map((lock) => (
              <li key={lock.name}>
                <button
                  type="button"
                  className="flex w-full min-w-0 flex-col gap-0.5 px-3 py-2 text-left text-xs hover:bg-muted"
                  onClick={() => {
                    setOpen(false)
                    openLock(lock.name)
                  }}
                >
                  <span className="truncate font-mono font-medium">
                    {lock.name}
                  </span>
                  <span className="truncate text-muted-foreground">
                    {lock.holder === null
                      ? "Free"
                      : `Held by ${titleOf(lock.holder.sessionId)}`}
                    {lock.queue.length > 0
                      ? ` · ${lock.queue.length} waiting`
                      : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
