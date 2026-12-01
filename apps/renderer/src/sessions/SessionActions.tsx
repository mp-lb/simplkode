import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useAtomValue, useSetAtom } from "jotai"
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
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionLabels } from "./data/useSessionLabels"
import { archiveSessionAtom } from "./sidebar/archiveSessionAtom"
import { formatWake } from "./sidebar/formatWake"
import { isSnoozed } from "./sidebar/isSnoozed"
import { snoozeChoices } from "./sidebar/snoozeChoices"
import { useNow } from "./sidebar/useNow"
import { notesEditorAtom } from "./notes/notesEditorAtom"
import { tagEditorAtom } from "./tags/tagEditorAtom"

/** Tags, notes, pin, snooze and archive buttons for the open session's header. */
export function SessionActions({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const labels = useSessionLabels().get(id)
  const archiveSession = useAtomValue(archiveSessionAtom)
  const editTags = useSetAtom(tagEditorAtom)
  const editNotes = useSetAtom(notesEditorAtom)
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
          if (app) void callSessions(app.pin({ id, pinned: !pinned }))
        }}
      >
        {pinned ? <PinOff /> : <Pin />}
      </ActionButton>
      <DropdownMenu>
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
          <TooltipContent>
            {snoozed && labels?.snoozedUntil
              ? `Snoozed until ${formatWake(labels.snoozedUntil, new Date(now))}`
              : "Snooze"}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Snooze until</DropdownMenuLabel>
            {snoozeChoices.map((choice) => (
              <DropdownMenuItem
                key={choice.label}
                onClick={() => {
                  if (app)
                    void callSessions(
                      app.snooze({
                        id,
                        until: choice.until(new Date()).toISOString(),
                      })
                    )
                }}
              >
                <AlarmClock />
                {choice.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          {snoozed ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  if (app) void callSessions(app.snooze({ id, until: null }))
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
          if (!archived) archiveSession?.archive(id)
          else if (app) void callSessions(app.archive({ id, archived: false }))
        }}
      >
        {archived ? <ArchiveRestore /> : <Archive />}
      </ActionButton>
    </div>
  )
}

function ActionButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
