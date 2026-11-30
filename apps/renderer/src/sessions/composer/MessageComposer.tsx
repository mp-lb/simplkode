import type { AttachmentId } from "@mp-lb/simplcode-sessions"
import { ArrowUp, Square } from "lucide-react"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { focusSidebar } from "../../shortcuts/focusSidebar"
import { useShortcut } from "../../shortcuts/useShortcut"
import { readyAttachmentIds } from "../attachments/readyAttachmentIds"
import { useComposerAttachments } from "../attachments/useComposerAttachments"
import { AttachButton } from "./AttachButton"
import { AttachmentStrip } from "./AttachmentStrip"

type MessageComposerProps = {
  placeholder: string
  /** Puts the cursor in the box when it appears, as for a new chat. */
  autoFocus?: boolean
  disabled?: boolean
  running?: boolean
  /** Controls beside the attach button, such as the access mode. */
  leadingControls?: ReactNode
  /** Controls beside the send button, such as the model. */
  trailingControls?: ReactNode
  onSend: (text: string, attachments: AttachmentId[]) => Promise<boolean>
  onStop?: () => void
}

/**
 * The message box: Enter sends, Shift+Enter adds a line, Escape goes back to
 * the sidebar. Files can be attached, pasted or dropped; sending waits until
 * they've uploaded.
 */
export function MessageComposer({
  placeholder,
  autoFocus = false,
  disabled = false,
  running = false,
  leadingControls,
  trailingControls,
  onSend,
  onStop,
}: MessageComposerProps) {
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)

  const escapeRef = useShortcut<HTMLTextAreaElement>(
    "backToSidebar",
    focusSidebar
  )

  const box = useRef<HTMLTextAreaElement | null>(null)

  const ref = useCallback(
    (element: HTMLTextAreaElement | null) => {
      box.current = element
      escapeRef(element)
    },
    [escapeRef]
  )

  // The box may start disabled while it connects, so focus it once enabled.
  useEffect(() => {
    if (autoFocus && !disabled) box.current?.focus()
  }, [autoFocus, disabled])

  const { attachments, add, remove, clear, canAttach } =
    useComposerAttachments()

  const ready = readyAttachmentIds(attachments)

  const canSend =
    !disabled &&
    !sending &&
    ready !== null &&
    (text.trim() !== "" || ready.length > 0)

  const send = async () => {
    if (!canSend) return

    setSending(true)

    try {
      if (await onSend(text.trim(), ready)) {
        setText("")
        clear()
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      className="flex flex-col border bg-background"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault()
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length === 0) return

        event.preventDefault()
        add([...event.dataTransfer.files])
      }}
    >
      <AttachmentStrip attachments={attachments} onRemove={remove} />
      <Textarea
        ref={ref}
        aria-label="Message"
        // The same text size and padding as a sent message.
        className="max-h-60 min-h-12 resize-none border-0 px-3 py-2 text-sm shadow-none focus-visible:ring-0 md:text-sm"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          if (event.clipboardData.files.length === 0) return

          event.preventDefault()
          add([...event.clipboardData.files])
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            void send()
          }
        }}
      />
      <div className="flex items-center gap-1 p-1">
        <AttachButton disabled={disabled || !canAttach} onFiles={add} />
        {leadingControls}
        <div className="flex-1" />
        {trailingControls}
        {running && onStop ? (
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label="Stop"
            onClick={onStop}
          >
            <Square />
          </Button>
        ) : null}
        <Button type="submit" size="icon" aria-label="Send" disabled={!canSend}>
          <ArrowUp />
        </Button>
      </div>
    </form>
  )
}
