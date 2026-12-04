import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"
import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  Mail,
  MailOpen,
  Pin,
  PinOff,
  Sun,
} from "lucide-react"
import type { ComponentType, ReactNode } from "react"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { isSnoozed } from "./isSnoozed"
import { isUnread } from "./isUnread"
import { snoozeChoices } from "./snoozeChoices"

/** The parts of a menu the items render with: a dropdown's or a context menu's. */
export type MenuKit = {
  Item: ComponentType<{ onClick?: () => void; children?: ReactNode }>
  Group: ComponentType<{ children?: ReactNode }>
  Label: ComponentType<{ children?: ReactNode }>
  Separator: ComponentType
}

/**
 * A session's menu items: snooze, wake, mark read or unread, pin and
 * archive. The row's "…" menu and its right-click menu both show them, so
 * the two never drift apart.
 */
export function SessionMenuItems({
  kit: { Item, Group, Label, Separator },
  session,
  labels,
  now,
  onArchive,
  onSnooze,
}: {
  kit: MenuKit
  session: Session
  labels: SessionLabels | undefined
  now: number
  /** Archives the chat, moving the selection off it first. */
  onArchive: () => void
  /** Snoozes the chat, moving the selection off it first. */
  onSnooze: (until: Date) => void
}) {
  const connection = useSessionsConnection()
  const snoozed = isSnoozed(labels, now)
  const archived = labels?.archived === true
  const pinned = labels?.pinnedAt != null
  const unread = isUnread(session, labels)

  const wake = () => {
    if (connection)
      void callSessions(connection.app.snooze({ id: session.id, until: null }))
  }

  const markRead = (read: boolean) => {
    if (connection)
      void callSessions(connection.app.markRead({ id: session.id, read }))
  }

  const pin = (value: boolean) => {
    if (connection)
      void callSessions(connection.app.pin({ id: session.id, pinned: value }))
  }

  const unarchive = () => {
    if (connection)
      void callSessions(
        connection.app.archive({ id: session.id, archived: false })
      )
  }

  return (
    <>
      <Group>
        <Label>Snooze until</Label>
        {snoozeChoices.map((choice) => (
          <Item
            key={choice.label}
            onClick={() => onSnooze(choice.until(new Date()))}
          >
            <AlarmClock />
            {choice.label}
          </Item>
        ))}
      </Group>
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
    </>
  )
}
