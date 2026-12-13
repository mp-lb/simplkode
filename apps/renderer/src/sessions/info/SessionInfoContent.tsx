import type { SessionId } from "@mp-lb/simplkode-sessions"
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { useSessionList } from "../data/useSessionList"
import { NotesMarkdown } from "../notes/NotesMarkdown"
import { DebugLog } from "../feed/debug/DebugLog"
import { useFeedState } from "../feed/t3like/useFeedState"
import { buildSessionInfo } from "./buildSessionInfo"
import { CopyButton } from "./CopyButton"
import { formatInfoTimestamp } from "./formatInfoTimestamp"
import { InfoRow } from "./InfoRow"

/** Loads and displays a session's timestamps, provider UUIDs, settings and raw records. */
export function SessionInfoContent({ id }: { id: SessionId }) {
  const session = useSessionList().find((item) => item.id === id)
  const labels = useSessionLabels().get(id)
  const repos = useRepos()
  const reposById = new Map(repos.map((repo) => [repo.id, repo]))
  const feed = useFeedState(id)

  const info = buildSessionInfo({ id, session, labels, feed, reposById })
  const fullJson = JSON.stringify(info.raw, null, 2)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="truncate">{info.title}</DialogTitle>
        <DialogDescription>
          Session metadata, provider IDs, and permanent settings
        </DialogDescription>
      </DialogHeader>
      <dl className="divide-y text-xs">
        <InfoRow label="Session ID" value={info.id} mono copyValue={info.id} />
        {feed === null ? (
          <InfoRow label="Provider session" value="Loading…" />
        ) : info.providerThreads.length === 0 ? (
          <InfoRow label="Provider session" value="None yet" />
        ) : (
          info.providerThreads.map((pt) => {
            const label =
              info.providerThreads.length > 1 && pt.isActive
                ? `${pt.driver} (active)`
                : pt.driver

            const uuid = pt.nativeId ?? pt.id

            return (
              <InfoRow
                key={pt.id}
                label={`Provider (${label})`}
                value={
                  pt.providerSessionId && pt.providerSessionId !== uuid
                    ? `${uuid} · session ${pt.providerSessionId}`
                    : uuid
                }
                mono
                copyValue={uuid}
              />
            )
          })
        )}
        <InfoRow
          label="Created"
          value={formatInfoTimestamp(info.createdAt)}
          copyValue={info.createdAt ?? undefined}
        />
        <InfoRow
          label="Last interacted"
          value={formatInfoTimestamp(info.lastInteractedAt)}
          copyValue={info.lastInteractedAt ?? undefined}
        />
        <InfoRow
          label="Last messaged"
          value={formatInfoTimestamp(info.lastMessagedAt)}
          copyValue={info.lastMessagedAt ?? undefined}
        />
        <InfoRow
          label="Last reply"
          value={formatInfoTimestamp(info.lastReplyAt)}
          copyValue={info.lastReplyAt ?? undefined}
        />
        <InfoRow
          label="Updated"
          value={formatInfoTimestamp(info.updatedAt)}
          copyValue={info.updatedAt ?? undefined}
        />
        {info.archivedAt ? (
          <InfoRow
            label="Archived"
            value={formatInfoTimestamp(info.archivedAt)}
            copyValue={info.archivedAt}
          />
        ) : null}
        {info.pinnedAt ? (
          <InfoRow
            label="Pinned"
            value={formatInfoTimestamp(info.pinnedAt)}
            copyValue={info.pinnedAt}
          />
        ) : null}
        {info.snoozedUntil ? (
          <InfoRow
            label="Snoozed until"
            value={formatInfoTimestamp(info.snoozedUntil)}
            copyValue={info.snoozedUntil}
          />
        ) : null}
        {info.readAt ? (
          <InfoRow
            label="Last read"
            value={formatInfoTimestamp(info.readAt)}
            copyValue={info.readAt}
          />
        ) : null}
        {info.model ? <InfoRow label="Model" value={info.model} mono /> : null}
        {info.access ? <InfoRow label="Access" value={info.access} /> : null}
        {info.status ? <InfoRow label="Status" value={info.status} /> : null}
        {info.parentId ? (
          <InfoRow
            label="Parent session"
            value={info.parentId}
            mono
            copyValue={info.parentId}
          />
        ) : null}
        {info.takesMessages !== null ? (
          <InfoRow
            label="Takes messages"
            value={info.takesMessages ? "Yes" : "No (harness subagent)"}
          />
        ) : null}
        {info.cwd ? (
          <InfoRow
            label="Working folder"
            value={info.cwd}
            mono
            copyValue={info.cwd}
          />
        ) : null}
        {info.repos.length > 0 ? (
          <InfoRow label="Repos" value={info.repos.join(", ")} />
        ) : null}
        {info.tags.length > 0 ? (
          <InfoRow label="Tags" value={info.tags.join(", ")} />
        ) : null}
        {info.notes ? (
          <InfoRow label="Notes" value={<NotesMarkdown notes={info.notes} />} />
        ) : null}
      </dl>
      <div className="flex flex-col gap-2 pt-1">
        <div className="flex items-center justify-between">
          <span className="font-medium text-muted-foreground">Raw objects</span>
          <CopyButton value={fullJson} label="Copy all JSON" />
        </div>
        <DebugLog
          label="session"
          value={info.raw.session}
          defaultOpen={false}
        />
        <DebugLog label="labels" value={info.raw.labels} defaultOpen={false} />
        <DebugLog
          label="engine thread & provider records"
          value={{
            thread: info.raw.thread,
            providerThreads: info.raw.providerThreads,
            providerSessions: info.raw.providerSessions,
          }}
          defaultOpen={false}
        />
      </div>
    </>
  )
}
