import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplcode-app"
import type { FeedState, Session, SessionId } from "@mp-lb/simplcode-sessions"
import * as DateTime from "effect/DateTime"
import { lastInteractedAt } from "../sidebar/lastInteractedAt"

export type ProviderThreadInfo = {
  readonly id: string
  readonly driver: string
  readonly nativeId: string | null
  readonly providerSessionId: string | null
  readonly status: string
  readonly isActive: boolean
}

export type SessionInfoData = {
  readonly title: string
  readonly id: SessionId
  readonly createdAt: string | null
  readonly lastInteractedAt: string | null
  readonly lastMessagedAt: string | null
  readonly lastReplyAt: string | null
  readonly updatedAt: string | null
  readonly archivedAt: string | null
  readonly pinnedAt: string | null
  readonly snoozedUntil: string | null
  readonly readAt: string | null
  readonly status: string | null
  readonly model: string | null
  readonly access: string | null
  readonly parentId: string | null
  readonly takesMessages: boolean | null
  readonly cwd: string | null
  readonly repos: ReadonlyArray<string>
  readonly tags: ReadonlyArray<string>
  readonly notes: string | null
  readonly providerThreads: ReadonlyArray<ProviderThreadInfo>
  readonly raw: {
    readonly session: Session | null
    readonly labels: SessionLabels | null
    readonly thread: FeedState["thread"] | null
    readonly providerThreads: FeedState["providerThreads"] | null
    readonly providerSessions: FeedState["providerSessions"] | null
  }
}

/** Collects display fields and raw objects for a session's info modal. */
export function buildSessionInfo({
  id,
  session,
  labels,
  feed,
  reposById,
}: {
  id: SessionId
  session: Session | undefined
  labels: SessionLabels | undefined
  feed: FeedState | null
  reposById: ReadonlyMap<RepoId, Repo>
}): SessionInfoData {
  const thread = feed?.thread ?? null

  const createdAt =
    session?.createdAt ?? (thread ? DateTime.formatIso(thread.createdAt) : null)

  const updatedAt =
    session?.updatedAt ?? (thread ? DateTime.formatIso(thread.updatedAt) : null)

  const model = session
    ? `${session.model.provider} / ${session.model.model}`
    : thread
      ? `${thread.modelSelection.instanceId} / ${thread.modelSelection.model}`
      : null

  const repos = (labels?.repos ?? []).map((entry) => {
    const slug = reposById.get(entry.id)?.slug ?? entry.id

    return entry.worktree ? `${slug} (${entry.worktree})` : slug
  })

  const providerThreads = (feed?.providerThreads ?? []).map((pt) => ({
    id: pt.id,
    driver: pt.driver,
    nativeId: pt.nativeThreadRef?.nativeId ?? null,
    providerSessionId: pt.providerSessionId,
    status: pt.status,
    isActive: thread?.activeProviderThreadId === pt.id,
  }))

  return {
    title: session?.title ?? thread?.title ?? "Session",
    id,
    createdAt,
    lastInteractedAt: session ? lastInteractedAt(session) : createdAt,
    lastMessagedAt: session?.lastMessagedAt ?? null,
    lastReplyAt: session?.lastReplyAt ?? null,
    updatedAt,
    archivedAt: labels?.archivedAt ?? null,
    pinnedAt: labels?.pinnedAt ?? null,
    snoozedUntil: labels?.snoozedUntil ?? null,
    readAt: labels?.readAt ?? null,
    status: session?.status ?? null,
    model,
    access: session?.access ?? thread?.runtimeMode ?? null,
    parentId: session?.parentId ?? thread?.lineage.parentThreadId ?? null,
    takesMessages: session?.takesMessages ?? null,
    cwd: thread?.cwd ?? null,
    repos,
    tags: labels?.tags ?? [],
    notes: labels?.notes ? labels.notes : null,
    providerThreads,
    raw: {
      session: session ?? null,
      labels: labels ?? null,
      thread,
      providerThreads: feed?.providerThreads ?? null,
      providerSessions: feed?.providerSessions ?? null,
    },
  }
}
