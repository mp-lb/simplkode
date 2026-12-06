import { useState } from "react"
import { Input } from "@/components/ui/input"

/** The commit message: Enter commits, Escape goes back to the list. */
export function GitCommitMessage({
  slugs,
  onSubmit,
  onCancel,
}: {
  slugs: ReadonlyArray<string>
  onSubmit: (message: string) => void
  onCancel: () => void
}) {
  const [message, setMessage] = useState("")

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-muted-foreground">
        Commit every change in {slugs.join(", ")}
      </span>
      <Input
        autoFocus
        placeholder="Commit message, then Enter (Escape to go back)"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return

          if (event.key === "Escape") {
            // Back to the list, rather than closing the dialog.
            event.preventDefault()
            event.stopPropagation()
            onCancel()
          } else if (event.key === "Enter") {
            event.preventDefault()
            if (message.trim()) onSubmit(message.trim())
          }
        }}
      />
    </label>
  )
}
