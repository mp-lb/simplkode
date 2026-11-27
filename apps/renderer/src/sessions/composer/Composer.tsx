import { ArrowUpIcon, SquareIcon } from "lucide-react"
import { useState, type FormEvent, type KeyboardEvent } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type ComposerProps = {
  onSubmit: (text: string) => Promise<unknown>
  placeholder: string
  /** Shows a stop button while the agent is working. */
  onStop?: () => void
  autoFocus?: boolean
}

/** Message input. Enter sends; Shift+Enter starts a new line. */
export function Composer({
  onSubmit,
  placeholder,
  onStop,
  autoFocus,
}: ComposerProps) {
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const canSend = text.trim().length > 0 && !sending

  const submit = async () => {
    if (!canSend) return
    setSending(true)

    try {
      await onSubmit(text)
      setText("")
    } catch {
      // The caller reports the failure; keep the text so it can be resent.
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return
    event.preventDefault()
    void submit()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 border bg-background p-2 focus-within:border-ring"
    >
      <Textarea
        aria-label="Message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="max-h-60 min-h-12 resize-none border-0 bg-transparent p-1 text-sm focus-visible:ring-0 dark:bg-transparent"
      />
      <div className="flex justify-end gap-2">
        {onStop ? (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Stop"
            onClick={onStop}
          >
            <SquareIcon />
          </Button>
        ) : null}
        <Button
          type="submit"
          size="icon-sm"
          aria-label="Send"
          disabled={!canSend}
        >
          <ArrowUpIcon />
        </Button>
      </div>
    </form>
  )
}
