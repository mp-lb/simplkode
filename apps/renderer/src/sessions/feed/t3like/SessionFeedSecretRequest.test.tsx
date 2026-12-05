import type { FeedState, Transcript } from "@mp-lb/simplcode-sessions"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { ComposerHandle } from "../../composer/ComposerHandle"
import {
  makeProviderSession,
  makeProviderTurn,
  makeRun,
  makeTurnItem,
  prompt,
} from "./testing/feedFixtures"
import { makeFeedState } from "./testing/makeFeedState"
import { SessionFeedT3Like } from "./SessionFeedT3Like"

const feedState = vi.hoisted(() => ({ current: null as FeedState | null }))
const answerSecret = vi.hoisted(() => vi.fn())
vi.mock("./useFeedWindow", () => ({
  useFeedWindow: (sessionId: string, earlierPages: number) =>
    feedState.current && { sessionId, earlierPages, feed: feedState.current },
}))
vi.mock("./timeline/useAnswerSecret", () => ({
  useAnswerSecret: () => answerSecret,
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

const card = (secretStatus: string, fields?: unknown) =>
  makeTurnItem(2, {
    id: "card-1",
    type: "secret_request",
    status: secretStatus === "pending" ? "waiting" : "completed",
    label: "Sudo password",
    reason: "Installs the package.",
    delivery: "file",
    secretStatus,
    ...(fields === undefined ? {} : { fields }),
  })

const renderFeed = (item: ReturnType<typeof card>) => {
  feedState.current = makeFeedState({
    runs: [makeRun({})],
    providerSessions: [makeProviderSession()],
    providerTurns: [makeProviderTurn("running")],
    visibleTurnItems: [prompt, item],
  })
  return render(
    <SessionFeedT3Like
      transcript={transcript}
      composer={composer}
      openSessionId={null}
      onOpenSession={vi.fn()}
    />
  )
}

describe("secret request cards in the T3-like feed", () => {
  it("sends the typed value through answerSecret and empties the card", async () => {
    answerSecret.mockReset().mockResolvedValue(null)
    renderFeed(card("pending"))
    expect(screen.getByText("Installs the package.")).toBeInTheDocument()
    expect(
      screen.getByText(/a private file this agent's commands can read/)
    ).toBeInTheDocument()

    const input = screen.getByLabelText("Sudo password")
    fireEvent.change(input, { target: { value: " hunter2 " } })
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save securely" }))
    })

    expect(answerSecret).toHaveBeenCalledWith({
      threadId: "t1",
      turnItemId: "card-1",
      answer: { type: "save", secret: "hunter2" },
    })
    expect(input).toHaveValue("")
    expect(document.body.textContent).not.toContain("hunter2")
  })

  it("puts the values back and shows the message when answering fails", async () => {
    answerSecret
      .mockReset()
      .mockResolvedValue("The agent that asked has stopped.")
    renderFeed(card("pending"))
    const input = screen.getByLabelText("Sudo password")
    fireEvent.change(input, { target: { value: "hunter2" } })
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save securely" }))
    })
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("has stopped")
    )
    expect(input).toHaveValue("hunter2")
  })

  it("declines, and answers a card with fields by field name", async () => {
    answerSecret.mockReset().mockResolvedValue(null)
    renderFeed(
      card("pending", [
        { name: "email", label: "Email", secret: false },
        { name: "password", label: "Password" },
      ])
    )
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "qa@acme.dev" },
    })
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "pw" },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save securely" }))
    })
    expect(answerSecret).toHaveBeenLastCalledWith({
      threadId: "t1",
      turnItemId: "card-1",
      answer: {
        type: "save",
        values: { email: "qa@acme.dev", password: "pw" },
      },
    })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Decline" }))
    })
    expect(answerSecret).toHaveBeenLastCalledWith({
      threadId: "t1",
      turnItemId: "card-1",
      answer: { type: "decline" },
    })
  })

  it("shows an answered card as a row with its outcome", () => {
    renderFeed(card("saved"))
    expect(
      screen.getByText(/Saved securely and kept private/)
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Save securely" })).toBeNull()
  })
})
