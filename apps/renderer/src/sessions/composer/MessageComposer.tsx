import type { ChatAttachment, EnvironmentId } from "@mp-lb/simplcode-contracts"
import { ArrowUp, Square } from "lucide-react"
import { type ReactNode, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { toChatAttachments } from "../attachments/toChatAttachments"
import { useComposerAttachments } from "../attachments/useComposerAttachments"
import { AttachButton } from "./AttachButton"
import { AttachmentStrip } from "./AttachmentStrip"

type MessageComposerProps = {
  environmentId: EnvironmentId | null
  placeholder: string
  disabled?: boolean
  running?: boolean
  /** Controls beside the attach button, such as the access mode. */
  leadingControls?: ReactNode
  /** Controls beside the send button, such as the model. */
  trailingControls?: ReactNode
  onSend: (text: string, attachments: ChatAttachment[]) => Promise<boolean>
  onStop?: () => void
}

/**
 * The message box: Enter sends, Shift+Enter adds a line. Files can be
 * attached, pasted or dropped; sending waits until they've uploaded.
 */
export function MessageComposer({
  environmentId,
  placeholder,
  disabled = false,
  running = false,
  leadingControls,
  trailingControls,
  onSend,
  onStop,
}: MessageComposerProps) {
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const { attachments, add, remove, clear } =
    useComposerAttachments(environmentId)
  const ready = toChatAttachments(attachments)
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
        aria-label="Message"
        className="max-h-60 min-h-12 resize-none border-0 shadow-none focus-visible:ring-0"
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
        <AttachButton disabled={disabled || !environmentId} onFiles={add} />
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
