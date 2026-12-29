import { fireEvent, render, screen, within } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, expect, it, vi } from "vitest"
import { openLockAtom } from "../locks/openLockAtom"
import { tagFilterAtom } from "./sidebar/tagFilterAtom"
import { SessionLabels } from "./SessionLabels"

vi.mock("../fleet/useChatComputer", () => ({
  useChatComputer: () => ({
    id: "desk",
    name: "Desk",
    state: { status: "online" },
  }),
}))

vi.mock("../repos/useRepos", () => ({
  useRepos: () => [{ id: "app", slug: "app", type: "folder", emoji: "" }],
}))

vi.mock("./data/useSessionLabels", () => ({
  useSessionLabels: () =>
    new Map([
      ["chat", { tags: ["dev"], repos: [{ id: "app", worktree: null }] }],
    ]),
}))

vi.mock("../locks/useLocks", () => ({
  useLocks: () => [
    { name: "deploy", holder: null, queue: [{ sessionId: "chat" }] },
  ],
}))

afterEach(() => vi.restoreAllMocks())

it("keeps overflow actions available and counts all four types at narrow widths", async () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return { width: this.classList.contains("flex-1") ? 45 : 40 } as DOMRect
    }
  )

  const store = createStore()
  render(
    <Provider store={store}>
      <SessionLabels id={"chat" as never} subagent={false} />
    </Provider>
  )

  fireEvent.click(screen.getByRole("button", { name: "4 more" }))
  const list = within(await screen.findByRole("list", { name: "Labels" }))
  expect(list.getByLabelText("On Desk")).toBeInTheDocument()
  expect(list.getByTitle("About app")).toBeInTheDocument()
  fireEvent.click(list.getByTitle("Filter by dev"))
  expect(store.get(tagFilterAtom).included).toContain("dev")
  fireEvent.click(list.getByTitle(/Waiting for the lock deploy/))
  expect(store.get(openLockAtom)).toBe("deploy")
})

it("shows Quick chat in the repo slot and keeps tag actions on phones", async () => {
  render(<SessionLabels id={"chat" as never} subagent={false} quickChat />)

  fireEvent.click(screen.getByRole("button", { name: "Session labels" }))
  const list = within(await screen.findByRole("list", { name: "Labels" }))
  expect(list.getByText("Quick chat")).toBeInTheDocument()
  expect(list.queryByTitle("About app")).toBeNull()
  expect(list.getByTitle("Filter by dev")).toBeInTheDocument()
})
