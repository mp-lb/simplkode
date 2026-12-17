import { fireEvent, render, screen } from "@testing-library/react"
import { Provider } from "jotai"
import { afterEach, expect, it } from "vitest"
import { ThemeSync } from "../theme/ThemeSync"
import { AppearanceSettings } from "./AppearanceSettings"

afterEach(() => {
  localStorage.clear()
  document.documentElement.className = ""
  document.documentElement.style.colorScheme = ""
})

it("restores the chosen mode, tone and font in a fresh settings store", async () => {
  const view = (
    <Provider>
      <ThemeSync />
      <AppearanceSettings />
    </Provider>
  )

  const first = render(view)
  fireEvent.click(screen.getByRole("tab", { name: "Dark" }))
  fireEvent.click(screen.getByRole("tab", { name: "Noir" }))
  fireEvent.keyDown(screen.getByRole("button", { name: /Font,/ }), {
    key: "ArrowDown",
  })

  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "Spectral" })
  )

  first.unmount()

  render(view)
  expect(screen.getByRole("tab", { name: "Dark" })).toHaveAttribute(
    "aria-selected",
    "true"
  )

  expect(screen.getByRole("tab", { name: "Noir" })).toHaveAttribute(
    "aria-selected",
    "true"
  )

  expect(screen.getByRole("button", { name: /Font, Spectral/ })).toBeVisible()
  expect(document.documentElement).toHaveClass(
    "dark",
    "theme-noir",
    "theme-font-spectral"
  )
})
