import type { QuickChatId, QuickChatModelChoice } from "@mp-lb/simplcode-app"
import { useSetAtom } from "jotai"
import { useEffect, useRef, useState } from "react"
import { ComposerFrame } from "../chat/composer/ComposerFrame"
import { ComposerPrimaryAction } from "../chat/composer/ComposerPrimaryAction"
import { ComposerTextarea } from "../chat/composer/ComposerTextarea"
import { StopAgentShortcut } from "../chat/composer/StopAgentShortcut"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import type { ModelOption } from "../sessions/model/ModelOption"
import { ArrowUp } from "lucide-react"
import { lastQuickChatModelAtom } from "./model/lastQuickChatModelAtom"
import { QuickChatModelPicker } from "./model/QuickChatModelPicker"

/**
 * A quick chat's message box: a question and the model to ask, with Stop
 * while an answer arrives. Built from the same parts as the agent
 * composer, without attachments, mentions or queueing.
 */
export function QuickChatComposer({
  chatId,
  model,
  options,
  answering,
  history,
  onModelChange,
  onSent,
  onError,
}: {
  /** The chat to ask in, or null to start one. */
  chatId: QuickChatId | null
  model: QuickChatModelChoice | null
  options: ReadonlyArray<ModelOption<QuickChatModelChoice>>
  answering: boolean
  /** Questions asked earlier, oldest first. Up in an empty box brings back the last. */
  history: readonly string[]
  onModelChange: (model: QuickChatModelChoice) => void
  onSent: (id: QuickChatId) => void
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const setLastModel = useSetAtom(lastQuickChatModelAtom)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const box = useRef<HTMLTextAreaElement | null>(null)

  const disabled = !connection

  const canSend =
    !disabled && !sending && !answering && model !== null && text.trim() !== ""

  // The box may start disabled while it connects, so focus it once enabled.
  useEffect(() => {
    if (!disabled) box.current?.focus()
  }, [disabled, chatId])

  const send = async () => {
    if (!canSend || !connection || !model) return

    setSending(true)
    onError(null)

    try {
      const sent = await callSessions(
        connection.app.sendQuickChat({ id: chatId, model, text: text.trim() })
      )

      if (sent.ok) {
        setText("")
        setLastModel(model)
        onSent(sent.value)
      } else {
        onError(sent.message)
      }
    } finally {
      setSending(false)
    }
  }

  const stop = () => {
    if (connection && chatId)
      void callSessions(connection.app.stopQuickChat({ id: chatId }))
  }

  return (
    <ComposerFrame
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {answering ? (
        <StopAgentShortcut screen="quickChats" onStop={stop} />
      ) : null}
      <ComposerTextarea
        ref={box}
        placeholder={chatId ? "Ask a follow-up…" : "Ask anything…"}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            void send()
          }

          // Like a shell: Up in an empty box brings back the last question.
          const last = history.at(-1)

          if (event.key === "ArrowUp" && text === "" && last !== undefined) {
            event.preventDefault()
            setText(last)
          }
        }}
      />
      <div className="flex items-center gap-1 p-1">
        <div className="flex-1" />
        <QuickChatModelPicker
          options={options}
          value={model}
          disabled={disabled}
          onChange={onModelChange}
        />
        <ComposerPrimaryAction
          sendIcon={ArrowUp}
          sending={sending}
          canSend={canSend}
          hasContent={text.trim() !== ""}
          running={answering}
          onStop={stop}
        />
      </div>
    </ComposerFrame>
  )
}
