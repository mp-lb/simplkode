import type { QuickChat, QuickChatId } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { ChatFooter } from "../chat/ChatFooter"
import { ChatTranscript } from "../chat/ChatTranscript"
import { useQuickChat } from "./data/useQuickChat"
import { DeleteQuickChatButton } from "./DeleteQuickChatButton"
import { QuickChatFeed } from "./feed/QuickChatFeed"
import { useQuickChatModel } from "./model/useQuickChatModel"
import { QuickChatComposer } from "./QuickChatComposer"
import { QuickChatEmpty } from "./QuickChatEmpty"
import { QuickChatHeader } from "./QuickChatHeader"

/**
 * The open quick chat, or a new one when `id` is null. Mount one per chat
 * (keyed by id), so each keeps its own scroll place and model pick.
 */
export function QuickChatView({
  id,
  onSelect,
}: {
  id: QuickChatId | null
  onSelect: (id: QuickChatId | null) => void
}) {
  if (id === null) return <QuickChatPane chat={null} onSelect={onSelect} />

  return <LoadedQuickChat id={id} onSelect={onSelect} />
}

function LoadedQuickChat({
  id,
  onSelect,
}: {
  id: QuickChatId
  onSelect: (id: QuickChatId | null) => void
}) {
  const state = useQuickChat(id)

  if (state.type === "loading") return null

  if (state.type === "missing")
    return <QuickChatPane chat={null} onSelect={onSelect} />

  return <QuickChatPane chat={state.chat} onSelect={onSelect} />
}

function QuickChatPane({
  chat,
  onSelect,
}: {
  chat: QuickChat | null
  onSelect: (id: QuickChatId | null) => void
}) {
  const { providers, options, model, setModel } = useQuickChatModel(
    chat?.model ?? null
  )
  const [error, setError] = useState<string | null>(null)
  const last = chat?.messages.at(-1)

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <QuickChatHeader
        title={chat?.title ?? "New quick chat"}
        actions={
          chat ? (
            <DeleteQuickChatButton id={chat.id} onDeleted={() => onSelect(null)} />
          ) : null
        }
      />
      <ChatTranscript
        scrollId={chat?.id ?? "new-quick-chat"}
        latest={
          last ? { id: last.id, fromUser: last.role === "user" } : undefined
        }
      >
        {chat && chat.messages.length > 0 ? (
          <QuickChatFeed messages={chat.messages} />
        ) : (
          <QuickChatEmpty hasKey={providers.some((p) => p.hasKey)} />
        )}
      </ChatTranscript>
      <ChatFooter>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <QuickChatComposer
          chatId={chat?.id ?? null}
          model={model}
          options={options}
          answering={chat?.answering ?? false}
          history={(chat?.messages ?? []).flatMap((message) =>
            message.role === "user" ? [message.text] : []
          )}
          onModelChange={setModel}
          onSent={(sentId) => {
            if (sentId !== chat?.id) onSelect(sentId)
          }}
          onError={setError}
        />
      </ChatFooter>
    </div>
  )
}
