import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, expect, it, vi } from "vitest"
import { openChatAtom } from "../../palette/openChatAtom"
import { sessionsDataContext } from "../data/sessionsDataContext"
import { SessionOverflowMenu } from "../SessionOverflowMenu"
import { DraftOrigin } from "./DraftOrigin"

afterEach(cleanup)

const id = "launched" as SessionId
const createdBy = "creator" as SessionId

function setup(available = true) {
  const store = createStore()
  const openChat = vi.fn()
  store.set(openChatAtom, { openChat, openDraft: vi.fn() })
  const creator = { id: createdBy, title: "Planning" } as Session
  const labels = { id, draftedBy: createdBy } as SessionLabels
  render(
    <Provider store={store}>
      <sessionsDataContext.Provider
        value={{
          sessions: available ? [creator] : [],
          labels: new Map([[id, labels]]),
          repos: null,
          locks: null,
        }}
      >
        <DraftOrigin createdBy={createdBy} draftRef="72933480" />
        <SessionOverflowMenu id={id} />
      </sessionsDataContext.Provider>
    </Provider>
  )

  return openChat
}

it("opens the creator from the draft and from the launched chat's menu", async () => {
  const openChat = setup()
  fireEvent.click(screen.getByRole("button", { name: "Planning" }))
  expect(openChat).toHaveBeenCalledWith(createdBy)
  openChat.mockClear()
  expect(screen.queryByText("Drafted by Planning")).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "More options" }))
  fireEvent.click(await screen.findByText("Drafted by Planning"))
  expect(openChat).toHaveBeenCalledWith(createdBy)
})

it("keeps the ref without offering a broken link to a missing chat", async () => {
  const openChat = setup(false)
  expect(screen.getByText("72933480")).toBeDefined()
  expect(screen.getByText("an agent").closest("button")).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "More options" }))
  fireEvent.click(await screen.findByText("Drafted by an agent"))
  expect(openChat).not.toHaveBeenCalled()
})
