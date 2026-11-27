import { ArrowUp, Square } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type MessageComposerProps = {
  placeholder: string
  disabled?: boolean
  running?: boolean
  onSend: (text: string) => Promise<boolean>
  onStop?: () => void
}

/** The message box: Enter sends, Shift+Enter adds a line. */
export function MessageComposer({
  placeholder,
  disabled = false,
  running = false,
  onSend,
  onStop,
}: MessageComposerProps) {
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)

  const send = async () => {
    const trimmed = text.trim()

    if (!trimmed || sending || disabled) return

    setSending(true)

    try {
      if (await onSend(trimmed)) setText("")
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      className="flex items-end gap-2 border bg-background p-2"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <Textarea
        aria-label="Message"
        className="max-h-60 min-h-10 flex-1 resize-none border-0 shadow-none focus-visible:ring-0"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            void send()
          }
        }}
      />
      {running && onStop ? (
        <Button type="button" size="icon" aria-label="Stop" onClick={onStop}>
          <Square />
        </Button>
      ) : null}
      <Button
        type="submit"
        size="icon"
        aria-label="Send"
        disabled={disabled || sending || !text.trim()}
      >
        <ArrowUp />
      </Button>
    </form>
  )
}
