import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Asks the user to type something in for a running action, such as a sign-in code. */
export function PromptForm({
  label,
  secret,
  onAnswer,
}: {
  label: string
  secret: boolean
  onAnswer: (value: string) => void
}) {
  const [value, setValue] = useState("")

  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim() !== "") onAnswer(value.trim())
      }}
    >
      <label className="text-muted-foreground">
        {label}
        <div className="mt-1 flex gap-1">
          <Input
            autoFocus
            type={secret ? "password" : "text"}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={value.trim() === ""}>
            Send
          </Button>
        </div>
      </label>
    </form>
  )
}
