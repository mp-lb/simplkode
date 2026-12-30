import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import {
  Archive,
  ArchiveRestore,
  CopyPlus,
  Info,
  Mail,
  MailOpen,
  Pencil,
  Pin,
  PinOff,
  Sun,
} from "lucide-react"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { sessionInfoAtom } from "../info/sessionInfoAtom"
import { usePinSession } from "../pin/usePinSession"
import { snoozeDialogAtom } from "../snooze/snoozeDialogAtom"
import { useWakeSession } from "../snooze/useWakeSession"
import { hasWoken } from "./hasWoken"
import { isSnoozed } from "./isSnoozed"
import { isUnread } from "./isUnread"
import type { MenuKit } from "./MenuKit"
import { SnoozeMenuItems } from "./SnoozeMenuItems"

/**
 * A session's menu items: snooze, wake, mark read or unread, pin, rename,
 * duplicate and archive. The row's "…" menu and its right-click menu both show them, so
 * the two never drift apart.
 */
export function SessionMenuItems({
  kit,
  session,
  labels,
  now,
  onArchive,
  onSnooze,
  onRename,
  onDuplicate,
}: {
  kit: MenuKit
  session: Session
  labels: SessionLabels | undefined
  now: number
  /** Archives the chat, moving the selection off it first. */
  onArchive: () => void
  /** Snoozes the chat, moving the selection off it first. */
  onSnooze: (until: Date) => void
  /** Opens the chat with its title ready to edit. */
  onRename: () => void
  /** Opens a new chat with its repos, tags and worktrees. */
  onDuplicate: () => void
}) {
  const { Item, Separator } = kit
  const connection = useSessionsConnection()
  const showInfo = useSetAtom(sessionInfoAtom)
  const openSnoozeDialog = useSetAtom(snoozeDialogAtom)
  const snoozed = isSnoozed(labels, now)
  const archived = labels?.archived === true
  const pinned = labels?.pinnedAt != null
  const woken = hasWoken(labels, now)
  const unread = isUnread(session, labels) || woken

  const wakeSession = useWakeSession()
  const wake = () => wakeSession(session.id)

  const markRead = (read: boolean) => {
    if (connection)
      void callSessions(connection.app.markRead({ id: session.id, read }))

    // Reading a chat that's back from a snooze clears the ended snooze.
    if (read && woken) wake()
  }

  const pinSession = usePinSession()
  const pin = (value: boolean) => pinSession(session.id, value)

  const unarchive = () => {
    if (connection)
      void callSessions(
        connection.app.archive({ id: session.id, archived: false })
      )
  }

  return (
    <>
      <SnoozeMenuItems
        kit={kit}
        onSnooze={onSnooze}
        onMore={() => openSnoozeDialog(session.id)}
      />
      <Separator />
      {snoozed ? (
        <Item onClick={wake}>
          <Sun />
          Wake now
        </Item>
      ) : null}
      {unread ? (
        <Item onClick={() => markRead(true)}>
          <MailOpen />
          Mark as read
        </Item>
      ) : (
        <Item onClick={() => markRead(false)}>
          <Mail />
          Mark as unread
        </Item>
      )}
      {pinned ? (
        <Item onClick={() => pin(false)}>
          <PinOff />
          Unpin
        </Item>
      ) : (
        <Item onClick={() => pin(true)}>
          <Pin />
          Pin
        </Item>
      )}
      <Item onClick={onRename}>
        <Pencil />
        Rename
      </Item>
      <Item onClick={onDuplicate}>
        <CopyPlus />
        Duplicate
      </Item>
      {archived ? (
        <Item onClick={unarchive}>
          <ArchiveRestore />
          Unarchive
        </Item>
      ) : (
        <Item onClick={onArchive}>
          <Archive />
          Archive
        </Item>
      )}
      <Separator />
      <Item onClick={() => showInfo(session.id)}>
        <Info />
        Info
      </Item>
    </>
  )
}
