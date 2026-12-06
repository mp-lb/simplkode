import type { DraftAttachment } from "@mp-lb/simplcode-app"
import type { AttachmentId } from "@mp-lb/simplcode-sessions"
import { ArrowUp, ListPlus, Square } from "lucide-react"
import {
  type ComponentType,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatKeys } from "../../shortcuts/formatKeys"
import { draftAttachments } from "../attachments/draftAttachments"
import { readyAttachmentIds } from "../attachments/readyAttachmentIds"
import { useComposerAttachments } from "../attachments/useComposerAttachments"
import { appendBlock } from "./appendBlock"
import { AttachButton } from "./AttachButton"
import { AttachmentStrip } from "./AttachmentStrip"
import type { ComposerHandle } from "./ComposerHandle"
import { MentionMenu } from "./mentions/MentionMenu"
import {
  useComposerMentions,
  type ComposerMentionsConfig,
} from "./mentions/useComposerMentions"

type MessageComposerProps = {
  placeholder: string
  /** Puts the cursor in the box when it appears, as for a new chat. */
  autoFocus?: boolean
  disabled?: boolean
  /** Names the send button, as "Launch" for a new chat; an arrow icon otherwise. */
  sendLabel?: string
  /** What `sendLabel` says while sending, if it should change. */
  sendingLabel?: string
  /** The icon beside `sendLabel`; an arrow by default. */
  sendIcon?: ComponentType | undefined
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
  /**
   * Sends as the next turn instead of steering, while `running`. Offered as a
   * button and as Mod+Enter.
   */
  onQueue?: (text: string, attachments: AttachmentId[]) => Promise<boolean>
  onStop?: () => void
  /** Prompts sent earlier, oldest first. Up in an empty box brings back the last. */
  history?: readonly string[]
  /** Enables `$` skill, `/` command, and `@` file mentions for this composer. */
  mentions?: ComposerMentionsConfig | undefined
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
  sendLabel,
  sendingLabel,
  sendIcon: SendIcon = ArrowUp,
  running = false,
  leadingControls,
  trailingControls,
  initial,
  onEdit,
  onSend,
  onQueue,
  onStop,
  history = [],
  mentions,
  ref,
}: MessageComposerProps) {
  const [text, setText] = useState(initial?.text ?? "")
  const [sending, setSending] = useState(false)

  const box = useRef<HTMLTextAreaElement | null>(null)
  // Reports edits, not the content the box started with. An upload counts
  // once it's finished, so the effect follows the uploaded attachments.
  const edited = useRef(false)

  const mention = useComposerMentions({
    config: mentions,
    disabled,
    text,
    onApply: (nextText, nextCursor) => {
      edited.current = true
      setText(nextText)
      requestAnimationFrame(() => {
        const element = box.current

        if (!element) return

        element.focus()
        element.setSelectionRange(nextCursor, nextCursor)
      })
    },
  })

  // The box may start disabled while it connects, so focus it once enabled.
  useEffect(() => {
    if (autoFocus && !disabled) box.current?.focus()
  }, [autoFocus, disabled])

  const { attachments, add, remove, clear, canAttach, unavailable } =
    useComposerAttachments(initial?.attachments)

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
    addFiles: (files) => {
      edited.current = true
      add(files)
    },
  }))

  const ready = readyAttachmentIds(attachments)

  const canSend =
    !disabled &&
    !sending &&
    ready !== null &&
    (text.trim() !== "" || ready.length > 0)

  const queueing = running && onQueue !== undefined

  const send = async (deliver = onSend) => {
    if (!canSend) return

    setSending(true)

    try {
      if (await deliver(text.trim(), ready)) {
        setText("")
        clear()
        mention.clear()
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      // Corner marks while the cursor is in the message box.
      className="corner-marks flex flex-col border bg-background has-[textarea:focus]:[--corner-on:1]"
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
      {mention.open && mention.triggerKind ? (
        <MentionMenu
          listId={mention.listId}
          triggerKind={mention.triggerKind}
          items={mention.items}
          activeItemId={mention.activeItemId}
          loading={mention.loading}
          hasFolders={mention.hasFolders}
          onHighlight={mention.setHighlightedId}
          onSelect={mention.selectItem}
        />
      ) : null}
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
        aria-autocomplete={mentions ? "list" : undefined}
        aria-expanded={mentions ? mention.open : undefined}
        aria-controls={mention.open ? mention.listId : undefined}
        aria-activedescendant={
          mention.open && mention.activeItemId
            ? `${mention.listId}-${encodeURIComponent(mention.activeItemId)}`
            : undefined
        }
        // The same text size and padding as a sent message.
        className="max-h-60 min-h-12 resize-none border-0 px-3 py-2 text-sm shadow-none focus-visible:ring-0 md:text-sm"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        onChange={(event) => {
          edited.current = true
          setText(event.target.value)
          mention.syncAfterEdit(event.target.value, event.target.selectionStart)
        }}
        onClick={(event) => {
          mention.syncCaret(
            event.currentTarget.value,
            event.currentTarget.selectionStart
          )
        }}
        onKeyUp={(event) => {
          if (
            event.key === "ArrowLeft" ||
            event.key === "ArrowRight" ||
            event.key === "Home" ||
            event.key === "End"
          ) {
            mention.syncCaret(
              event.currentTarget.value,
              event.currentTarget.selectionStart
            )
          }
        }}
        onBlur={() => mention.clear()}
        onPaste={(event) => {
          if (event.clipboardData.files.length === 0) return

          event.preventDefault()
          edited.current = true
          add([...event.clipboardData.files])
        }}
        onKeyDown={(event) => {
          if (mention.handleKeyDown(event)) return

          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            const queue = (event.metaKey || event.ctrlKey) && queueing
            void send(queue ? onQueue : onSend)
          }

          // Like a shell: Up in an empty box brings back the last prompt.
          const last = history.at(-1)

          if (event.key === "ArrowUp" && text === "" && last !== undefined) {
            event.preventDefault()
            edited.current = true
            setText(last)
          }
        }}
      />
      <div className="flex items-center gap-1 p-1">
        {unavailable ? null : (
          <AttachButton
            disabled={disabled || !canAttach}
            onFiles={(files) => {
              edited.current = true
              add(files)
            }}
          />
        )}
        {leadingControls}
        <div className="flex-1" />
        {trailingControls}
        {queueing ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Queue"
                  disabled={!canSend}
                  onClick={() => void send(onQueue)}
                />
              }
            >
              <ListPlus />
            </TooltipTrigger>
            <TooltipContent>
              Queue for the next turn ({formatKeys("mod+enter")[0]?.join("+")})
            </TooltipContent>
          </Tooltip>
        ) : null}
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
        {sendLabel ? (
          // While sending it shows a spinner rather than greying out.
          <Button
            type="submit"
            aria-busy={sending}
            disabled={!canSend && !sending}
          >
            {sending ? (sendingLabel ?? sendLabel) : sendLabel}
            {sending ? (
              <Spinner label="Sending" className="size-4" />
            ) : (
              <SendIcon />
            )}
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label="Send"
            disabled={!canSend}
          >
            <ArrowUp />
          </Button>
        )}
      </div>
    </form>
  )
}
