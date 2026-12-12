import type { FeedState, Transcript } from "@mp-lb/simplkode-sessions"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { ComposerHandle } from "../../composer/ComposerHandle"
import {
  at,
  command,
  makeProviderSession,
  makeProviderTurn,
  makeRun,
  makeTurnItem,
  prompt,
  reply,
} from "./testing/feedFixtures"
import { makeFeedState } from "./testing/makeFeedState"
import { SessionFeedT3Like } from "./SessionFeedT3Like"

const composer: ComposerHandle = {
  setText: vi.fn(),
  insertText: vi.fn(),
  focus: vi.fn(),
  addFiles: vi.fn(),
  submit: vi.fn(),
}

const transcript = {
  session: { id: "t1" },
  entries: [],
  requests: [],
} as unknown as Transcript

const loadEarlier = vi.fn()

const renderFeed = (feed: FeedState) =>
  render(
    <SessionFeedT3Like
      transcript={transcript}
      feedWindow={{ sessionId: transcript.session.id, earlierPages: 0, feed }}
      earlier={{ pages: 0, loadEarlier }}
      composer={composer}
      openSessionId={null}
      onOpenSession={vi.fn()}
    />
  )

const markdownReply = makeTurnItem(9, {
  id: "i-reply",
  type: "assistant_message",
  messageId: "m-reply",
  providerTurnId: "pt1",
  text: "Listed **both** folders.\n\n| Folder | Files |\n| --- | --- |\n| src | 3 |",
  streaming: false,
})

describe("SessionFeedT3Like", () => {
  it("asks for an earlier page when older history is left out", () => {
    loadEarlier.mockReset()
    renderFeed(
      makeFeedState({ hasMoreHistory: true, visibleTurnItems: [prompt] })
    )

    fireEvent.click(screen.getByRole("button", { name: "Load earlier turns" }))
    expect(loadEarlier).toHaveBeenCalledOnce()
  })

  it("offers no earlier turns once all history is shown", () => {
    renderFeed(makeFeedState({ visibleTurnItems: [prompt] }))
    expect(
      screen.queryByRole("button", { name: "Load earlier turns" })
    ).not.toBeInTheDocument()
  })

  it("shows the prompt, the tool work and the reply's markdown", () => {
    renderFeed(
      makeFeedState({
        runs: [makeRun({ status: "completed", completedAt: at(9) })],
        providerTurns: [makeProviderTurn("completed")],
        visibleTurnItems: [prompt, command(2), command(3), markdownReply],
      })
    )
    expect(screen.getByText("Hi")).toBeInTheDocument()
    expect(screen.getByText("both").tagName).toBe("STRONG")
    expect(screen.getByRole("table")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Worked for 9s/ }))
    expect(screen.getByText("Ran 2 commands")).toBeInTheDocument()
  })

  it("times the running turn in the working row", () => {
    renderFeed(
      makeFeedState({
        runs: [makeRun({ workStartedAt: at(1) })],
        providerSessions: [makeProviderSession()],
        providerTurns: [makeProviderTurn("running")],
        visibleTurnItems: [prompt, command(2, "running")],
      })
    )
    expect(screen.getByText(/Working for/)).toBeInTheDocument()
  })

  it("names the provider while it connects", () => {
    renderFeed(
      makeFeedState({
        runs: [makeRun({})],
        providerSessions: [makeProviderSession("connecting")],
        providerTurns: [makeProviderTurn("running")],
        visibleTurnItems: [prompt],
      })
    )
    // The label shows twice: once more under the activity shimmer, hidden from screen readers.
    const labels = screen.getAllByText("Connecting to Claude")
    expect(labels.some((label) => !label.closest("[aria-hidden]"))).toBe(true)
  })

  describe("Edit from here", () => {
    // A finished first turn on Claude, with checkpoints before and after it.
    const settled = (providerSessionId: string | null) =>
      makeFeedState({
        thread: {
          ...makeFeedState().thread,
          activeProviderThreadId: "pth1",
          modelSelection: { instanceId: "claudeAgent" },
        } as unknown as FeedState["thread"],
        runs: [makeRun({ status: "completed", completedAt: at(9) })],
        attempts: [
          { id: "a1", providerTurnId: "pt1" },
        ] as unknown as FeedState["attempts"],
        providerThreads: [
          {
            id: "pth1",
            providerSessionId,
            providerInstanceId: "claudeAgent",
          },
        ] as unknown as FeedState["providerThreads"],
        providerTurns: [makeProviderTurn("completed")],
        checkpoints: [
          { id: "c0", scopeId: "s1", runId: null, appRunOrdinal: null },
          { id: "c1", scopeId: "s1", runId: "r1", appRunOrdinal: 1 },
        ].map((checkpoint, ordinalWithinScope) => ({
          ...checkpoint,
          ordinalWithinScope,
          status: "missing",
        })) as unknown as FeedState["checkpoints"],
        visibleTurnItems: [prompt, reply(9)],
      })

    it("asks before rewinding to before a prompt", () => {
      renderFeed(settled("ps1"))
      fireEvent.click(screen.getByRole("button", { name: "Edit from here" }))
      expect(screen.getByText("Edit from here?")).toBeInTheDocument()
    })

    it("is hidden while the provider has no session to rewind", () => {
      renderFeed(settled(null))
      expect(
        screen.queryByRole("button", { name: "Edit from here" })
      ).not.toBeInTheDocument()
    })
  })
})
