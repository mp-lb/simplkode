import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  NotebookPen,
  Pin,
  PinOff,
  Sun,
  Tag,
} from "lucide-react"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { callSessions } from "../server/callSessions"
import { focusChat } from "../shortcuts/focusChat"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { ActionButton } from "./ActionButton"
import { useSessionLabels } from "./data/useSessionLabels"
import { formatWake } from "./sidebar/formatWake"
import { isSnoozed } from "./sidebar/isSnoozed"
import { moveSessionAtom } from "./sidebar/moveSessionAtom"
import { dropdownKit } from "./sidebar/menuKits"
import { SnoozeMenuItems } from "./sidebar/SnoozeMenuItems"
import { useNow } from "./sidebar/useNow"
import { notesEditorAtom } from "./notes/notesEditorAtom"
import { usePinSession } from "./pin/usePinSession"
import { snoozeDialogAtom } from "./snooze/snoozeDialogAtom"
import { useWakeSession } from "./snooze/useWakeSession"
import { snoozeMenuAtom } from "./snoozeMenuAtom"
import { tagEditorAtom } from "./tags/tagEditorAtom"

/** Tags, notes, pin, snooze and archive buttons for the open session's header. */
export function SessionActions({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels().get(id)
  const moveSession = useAtomValue(moveSessionAtom)
  const pinSession = usePinSession()
  const wakeSession = useWakeSession()
  const editTags = useSetAtom(tagEditorAtom)
  const editNotes = useSetAtom(notesEditorAtom)
  const openSnoozeDialog = useSetAtom(snoozeDialogAtom)
  // Open from the button or the snooze shortcut.
  const [snoozeMenu, setSnoozeMenu] = useAtom(snoozeMenuAtom)
  // Leaving the chat closes it, so it doesn't open again on coming back.
  useEffect(
    () => () => setSnoozeMenu((open) => (open === id ? null : open)),
    [id, setSnoozeMenu]
  )

  const pinned = labels?.pinnedAt != null
  const archived = labels?.archived === true

  // Re-renders as the snooze ends, so the button stops showing it.
  const now = useNow((at) => {
    const until = labels?.snoozedUntil ? Date.parse(labels.snoozedUntil) : NaN

    return until > at ? until : null
  })

  const snoozed = isSnoozed(labels, now)

  const app = connection?.app

  return (
    <div className="flex items-center gap-0.5">
      <ActionButton label="Tags" onClick={() => editTags(id)}>
        <Tag />
      </ActionButton>
      <ActionButton label="Notes" onClick={() => editNotes(id)}>
        <NotebookPen />
      </ActionButton>
      <ActionButton
        label={pinned ? "Unpin" : "Pin"}
        onClick={() => {
          pinSession(id, !pinned)
        }}
      >
        {pinned ? <PinOff /> : <Pin />}
      </ActionButton>
      <DropdownMenu
        open={snoozeMenu === id}
        onOpenChange={(open) => setSnoozeMenu(open ? id : null)}
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Snooze"
                    className={snoozed ? "text-foreground" : undefined}
                  />
                }
              />
            }
          >
            <AlarmClock />
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {snoozed && labels?.snoozedUntil
              ? `Snoozed until ${formatWake(labels.snoozedUntil, new Date(now))}`
              : "Snooze"}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          align="end"
          className="w-48"
          // The cursor goes back to the message box, not the button.
          finalFocus={() => {
            focusChat()
            return false
          }}
        >
          <SnoozeMenuItems
            kit={dropdownKit}
            onSnooze={(until) => moveSession?.snooze(id, until)}
            onMore={() => openSnoozeDialog(id)}
          />
          {snoozed ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  wakeSession(id)
                }}
              >
                <Sun />
                Wake now
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <ActionButton
        label={archived ? "Unarchive" : "Archive"}
        onClick={() => {
          if (!archived) moveSession?.archive(id)
          else if (app) void callSessions(app.archive({ id, archived: false }))
        }}
      >
        {archived ? <ArchiveRestore /> : <Archive />}
      </ActionButton>
    </div>
  )
}
