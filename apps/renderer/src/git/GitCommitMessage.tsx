import { useState } from "react"
import { Input } from "@/components/ui/input"

/** The commit message, sent with Enter. */
export function GitCommitMessage({
  onSubmit,
}: {
  onSubmit: (message: string) => void
}) {
  const [message, setMessage] = useState("")

  return (
    <Input
      autoFocus
      aria-label="Commit message"
      placeholder="Commit message, then Enter"
      value={message}
      onChange={(event) => setMessage(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return
        event.preventDefault()
        if (message.trim()) onSubmit(message.trim())
      }}
    />
  )
}
