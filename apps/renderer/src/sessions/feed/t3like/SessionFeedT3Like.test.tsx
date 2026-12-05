import type { FeedState, Transcript } from "@mp-lb/simplcode-sessions"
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
} from "./testing/feedFixtures"
import { makeFeedState } from "./testing/makeFeedState"
import { SessionFeedT3Like } from "./SessionFeedT3Like"

const feedState = vi.hoisted(() => ({ current: null as FeedState | null }))
const askedPages = vi.hoisted(() => ({ current: [] as number[] }))
vi.mock("./useFeedWindow", () => ({
  useFeedWindow: (sessionId: string, earlierPages: number) => {
    askedPages.current.push(earlierPages)
    return (
      feedState.current && { sessionId, earlierPages, feed: feedState.current }
    )
  },
}))

const composer: ComposerHandle = {
  setText: vi.fn(),
  insertText: vi.fn(),
  focus: vi.fn(),
  addFiles: vi.fn(),
}

const transcript = {
  session: { id: "t1" },
  entries: [],
  requests: [],
} as unknown as Transcript

const renderFeed = (feed: FeedState) => {
  feedState.current = feed
  return render(
    <SessionFeedT3Like
      transcript={transcript}
      composer={composer}
      openSessionId={null}
      onOpenSession={vi.fn()}
    />
  )
}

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
    askedPages.current = []
    renderFeed(
      makeFeedState({ hasMoreHistory: true, visibleTurnItems: [prompt] })
    )
    expect(askedPages.current.at(-1)).toBe(0)

    fireEvent.click(screen.getByRole("button", { name: "Load earlier turns" }))
    expect(askedPages.current.at(-1)).toBe(1)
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
})
