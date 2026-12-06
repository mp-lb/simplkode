import { act, renderHook } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"
import { noTagFilter } from "../sessions/sidebar/tagFilter"
import { tagFilterAtom } from "../sessions/sidebar/tagFilterAtom"
import { useRevealInSidebar } from "./useRevealInSidebar"

const setup = () => {
  const store = createStore()
  store.set(tagFilterAtom, { ...noTagFilter, included: ["bug"] })

  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  )

  const { result } = renderHook(() => useRevealInSidebar(), { wrapper })

  return { store, reveal: result.current }
}

describe("useRevealInSidebar", () => {
  it("keeps the filter when it already shows the chat", () => {
    const { store, reveal } = setup()
    act(() => reveal(["bug", "simplcode"]))

    expect(store.get(tagFilterAtom).included).toEqual(["bug"])
  })

  it("clears the filter when it would hide the chat", () => {
    const { store, reveal } = setup()
    act(() => reveal(["incident"]))

    expect(store.get(tagFilterAtom)).toEqual(noTagFilter)
  })
})
