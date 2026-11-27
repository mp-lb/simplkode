import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { Composer } from "./Composer"

describe("Composer", () => {
  it("sends on Enter and clears", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Composer onSubmit={onSubmit} placeholder="Ask" />)

    const input = screen.getByRole("textbox", { name: "Message" })
    await userEvent.type(input, "Hello{Enter}")

    expect(onSubmit).toHaveBeenCalledWith("Hello")
    expect(input).toHaveValue("")
  })

  it("adds a new line on Shift+Enter", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Composer onSubmit={onSubmit} placeholder="Ask" />)

    await userEvent.type(
      screen.getByRole("textbox"),
      "a{Shift>}{Enter}{/Shift}b"
    )

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole("textbox")).toHaveValue("a\nb")
  })

  it("keeps the text when sending fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("nope"))
    render(<Composer onSubmit={onSubmit} placeholder="Ask" />)

    await userEvent.type(screen.getByRole("textbox"), "Hello")
    await userEvent.click(screen.getByRole("button", { name: "Send" }))
    expect(screen.getByRole("textbox")).toHaveValue("Hello")
  })
})
