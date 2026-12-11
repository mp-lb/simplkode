import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplkode-app"
import type { FeedState, Session, SessionId } from "@mp-lb/simplkode-sessions"
import * as DateTime from "effect/DateTime"
import { describe, expect, it } from "vitest"
import { buildSessionInfo } from "./buildSessionInfo"

describe("buildSessionInfo", () => {
  it("combines session timestamps, labels, repos and provider thread UUIDs", () => {
    const id = "s-1" as SessionId
    const repoId = "r-1" as RepoId

    const session = {
      id,
      title: "Fix login",
      status: "idle",
      model: { provider: "claude", model: "claude-sonnet-4-6" },
      access: "edits",
      parentId: null,
      takesMessages: true,
      lastReplyAt: "2026-12-04T10:05:00.000Z",
      lastMessagedAt: "2026-12-04T10:04:00.000Z",
      createdAt: "2026-12-04T10:00:00.000Z",
      updatedAt: "2026-12-04T10:05:00.000Z",
    } as Session

    const labels: SessionLabels = {
      id,
      snoozedUntil: null,
      archived: true,
      archivedAt: "2026-12-04T12:00:00.000Z",
      pinnedAt: null,
      pinPosition: null,
      tags: ["bug"],
      repos: [{ id: repoId, worktree: "/tmp/wt-123" }],
      readAt: "2026-12-04T10:06:00.000Z",
      notes: "Check oauth callback",
      snoozeNote: "",
    }

    const feed = {
      thread: {
        id,
        title: "Fix login",
        cwd: "/tmp/chats/s-1/work",
        activeProviderThreadId: "pth-1",
        runtimeMode: "approval-required",
        modelSelection: { provider: "claudeAgent", model: "claude-sonnet-4-6" },
        lineage: { parentThreadId: null },
        createdAt: DateTime.makeUnsafe("2026-12-04T10:00:00.000Z"),
        updatedAt: DateTime.makeUnsafe("2026-12-04T10:05:00.000Z"),
      },
      providerThreads: [
        {
          id: "pth-1",
          driver: "claudeAgent",
          providerSessionId: "ps-1",
          nativeThreadRef: {
            driver: "claudeAgent",
            nativeId: "550e8400-e29b-41d4-a716-446655440000",
            strength: "strong",
          },
          status: "idle",
        },
      ],
      providerSessions: [],
    } as unknown as FeedState

    const reposById = new Map<RepoId, Repo>([
      [repoId, { id: repoId, slug: "app" } as unknown as Repo],
    ])

    const info = buildSessionInfo({ id, session, labels, feed, reposById })

    expect(info.title).toBe("Fix login")
    expect(info.createdAt).toBe("2026-12-04T10:00:00.000Z")
    expect(info.lastInteractedAt).toBe("2026-12-04T10:04:00.000Z")
    expect(info.archivedAt).toBe("2026-12-04T12:00:00.000Z")
    expect(info.cwd).toBe("/tmp/chats/s-1/work")
    expect(info.repos).toEqual(["app (/tmp/wt-123)"])
    expect(info.providerThreads).toEqual([
      {
        id: "pth-1",
        driver: "claudeAgent",
        nativeId: "550e8400-e29b-41d4-a716-446655440000",
        providerSessionId: "ps-1",
        status: "idle",
        isActive: true,
      },
    ])
  })

  it("falls back to thread metadata when the session is absent from list (such as a subagent)", () => {
    const id = "sub-1" as SessionId

    const feed = {
      thread: {
        id,
        title: "Subagent task",
        cwd: "/tmp/chats/parent/work",
        activeProviderThreadId: null,
        runtimeMode: "full-access",
        modelSelection: {
          instanceId: "claudeAgent",
          model: "claude-haiku-4-5",
        },
        lineage: { parentThreadId: "parent-1" },
        createdAt: DateTime.makeUnsafe("2026-12-04T11:00:00.000Z"),
        updatedAt: DateTime.makeUnsafe("2026-12-04T11:01:00.000Z"),
      },
      providerThreads: [],
      providerSessions: [],
    } as unknown as FeedState

    const info = buildSessionInfo({
      id,
      session: undefined,
      labels: undefined,
      feed,
      reposById: new Map(),
    })

    expect(info.title).toBe("Subagent task")
    expect(info.createdAt).toBe("2026-12-04T11:00:00.000Z")
    expect(info.lastInteractedAt).toBe("2026-12-04T11:00:00.000Z")
    expect(info.parentId).toBe("parent-1")
    expect(info.model).toBe("claudeAgent / claude-haiku-4-5")
  })
})
