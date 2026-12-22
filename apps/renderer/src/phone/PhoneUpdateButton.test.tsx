import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { PhoneUpdateButton } from "./PhoneUpdateButton"

function assets(script: string, style: string) {
  return `<script type="module" src="./assets/phone-${script}.js"></script>
    <link rel="stylesheet" href="./assets/phone-${style}.css">`
}

const request = vi.fn<typeof fetch>()
const button = () => screen.queryByRole("button", { name: "Restart to update" })

beforeEach(() => {
  document.head.insertAdjacentHTML("beforeend", assets("a", "b"))
  vi.stubGlobal("fetch", request)
  vi.spyOn(document, "hidden", "get").mockReturnValue(false)
})

afterEach(() => {
  document.head
    .querySelectorAll('[src^="./assets/phone-"], [href^="./assets/phone-"]')
    .forEach((node) => node.remove())

  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  request.mockReset()
})

it("offers an update on resume and clears it if the release rolls back", async () => {
  request
    .mockResolvedValueOnce(new Response(assets("a", "b")))
    .mockResolvedValueOnce(new Response(assets("c", "b")))
    .mockResolvedValueOnce(new Response(assets("a", "b")))

  await act(async () => {
    render(<PhoneUpdateButton />)
  })

  expect(request).toHaveBeenCalledWith(
    "/",
    expect.objectContaining({ cache: "no-store" })
  )

  expect(button()).toBeNull()

  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
  })

  expect(button()).toBeTruthy()

  await act(async () => {
    window.dispatchEvent(new Event("online"))
  })

  expect(button()).toBeNull()
})

it("retries offline and invalid responses and detects a CSS-only update", async () => {
  vi.useFakeTimers()
  request
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(new Response("<html>Sign in</html>"))
    .mockResolvedValueOnce(new Response(assets("a", "c")))

  render(<PhoneUpdateButton />)
  await act(() => vi.advanceTimersByTimeAsync(300_000))
  expect(button()).toBeNull()

  await act(() => vi.advanceTimersByTimeAsync(300_000))
  expect(button()).toBeTruthy()
})
