import type { DraftAttachment } from "@mp-lb/simplcode-app"
import type { AttachmentId } from "@mp-lb/simplcode-sessions"
import { ArrowUp, Square } from "lucide-react"
import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { draftAttachments } from "../attachments/draftAttachments"
import { readyAttachmentIds } from "../attachments/readyAttachmentIds"
import { useComposerAttachments } from "../attachments/useComposerAttachments"
import { appendBlock } from "./appendBlock"
import { AttachButton } from "./AttachButton"
import { AttachmentStrip } from "./AttachmentStrip"
import type { ComposerHandle } from "./ComposerHandle"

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
  /** What the box starts with, such as a saved draft's text and attachments. */
  initial?:
    | {
        readonly text: string
        readonly attachments: ReadonlyArray<DraftAttachment>
      }
    | undefined
  /** Called after each edit the user makes, with the box's text and uploaded attachments. */
  onEdit?: (content: {
    readonly text: string
    readonly attachments: DraftAttachment[]
  }) => void
  onSend: (text: string, attachments: AttachmentId[]) => Promise<boolean>
  onStop?: () => void
  /** Lets the session view (and through it, the feed) change the draft. */
  ref?: Ref<ComposerHandle> | undefined
}

/**
 * The message box: Enter sends, Shift+Enter adds a line. Files can be attached, pasted or dropped; sending waits until
 * they've uploaded.
 */
export function MessageComposer({
  placeholder,
  autoFocus = false,
  disabled = false,
  running = false,
  leadingControls,
  trailingControls,
  initial,
  onEdit,
  onSend,
  onStop,
  ref,
}: MessageComposerProps) {
  const [text, setText] = useState(initial?.text ?? "")
  const [sending, setSending] = useState(false)

  const box = useRef<HTMLTextAreaElement | null>(null)

  // The box may start disabled while it connects, so focus it once enabled.
  useEffect(() => {
    if (autoFocus && !disabled) box.current?.focus()
  }, [autoFocus, disabled])

  const { attachments, add, remove, clear, canAttach } = useComposerAttachments(
    initial?.attachments
  )

  // Reports edits, not the content the box started with. An upload counts
  // once it's finished, so the effect follows the uploaded attachments.
  const edited = useRef(false)
  const uploaded = draftAttachments(attachments)
  const uploadedKey = uploaded.map((attachment) => attachment.id).join(",")
  const latestEdit = useRef(onEdit)
  useEffect(() => {
    latestEdit.current = onEdit
  })

  useEffect(() => {
    if (edited.current) latestEdit.current?.({ text, attachments: uploaded })
    // uploaded is rebuilt each render; its ids are what change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, uploadedKey])

  const focusAtEnd = () => {
    const element = box.current
    if (!element) return
    element.focus()
    element.setSelectionRange(element.value.length, element.value.length)
  }

  // Changes from outside count as edits, so they're saved to the draft too.
  useImperativeHandle(ref, () => ({
    setText: (next) => {
      edited.current = true
      setText(next)
    },
    insertText: (block) => {
      edited.current = true
      setText((current) => appendBlock(current, block))
    },
    focus: () => requestAnimationFrame(focusAtEnd),
  }))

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
        edited.current = true
        add([...event.dataTransfer.files])
      }}
    >
      <AttachmentStrip
        attachments={attachments}
        onRemove={(attachment) => {
          edited.current = true
          remove(attachment)
        }}
      />
      <Textarea
        ref={box}
        aria-label="Message"
        // The same text size and padding as a sent message.
        className="max-h-60 min-h-12 resize-none border-0 px-3 py-2 text-sm shadow-none focus-visible:ring-0 md:text-sm"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(event) => {
          edited.current = true
          setText(event.target.value)
        }}
        onPaste={(event) => {
          if (event.clipboardData.files.length === 0) return

          event.preventDefault()
          edited.current = true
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
        <AttachButton
          disabled={disabled || !canAttach}
          onFiles={(files) => {
            edited.current = true
            add(files)
          }}
        />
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
