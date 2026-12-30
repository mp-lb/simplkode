import type { AttachmentId, Delivery, Session } from "@mp-lb/simplkode-sessions"
import { useAtomValue } from "jotai"
import { lastModelAtom } from "./model/lastModelAtom"
import { lastQuickChatModelAtom } from "./model/lastQuickChatModelAtom"
import { resolveDraftModel } from "./model/resolveDraftModel"
import type { Ref } from "react"
import { useMemo } from "react"
import { StopAgentShortcut } from "../chat/composer/StopAgentShortcut"
import { useRepos } from "../repos/useRepos"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { supportedAccess } from "./access/supportedAccess"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { mentionFoldersFromRepos } from "./composer/mentions/mentionFoldersFromRepos"
import { MessageComposer } from "./composer/MessageComposer"
import { useProviders } from "./data/useProviders"
import { useSessionLabels } from "./data/useSessionLabels"
import { draftIds } from "./drafts/draftIds"
import { useDrafts } from "./drafts/useDrafts"
import { useSaveDraft } from "./drafts/useSaveDraft"
import { providerKind } from "./kind/providerKind"
import { ModelPicker } from "./model/ModelPicker"
import { PlanUsageButton } from "./model/PlanUsageButton"
import { toModelOptions } from "./model/toModelOptions"
import { useWakeOnReply } from "./snooze/useWakeOnReply"
import { useSessionCall } from "./useSessionCall"

/**
 * A session's composer: follow-ups, stopping, and its model and access level.
 * Whatever's typed is kept as the chat's reply draft until it's sent.
 */
export function SessionComposer({
  session,
  history,
  onError,
  autoFocus = true,
  stopShortcut = true,
  ref,
}: {
  session: Session
  /** Prompts sent earlier, oldest first. */
  history: readonly string[]
  onError: (message: string | null) => void
  /** Off while the agent waits on an answer, which takes the cursor instead. */
  autoFocus?: boolean
  /** Off for a subagent beside its parent, so the shortcut stops the parent. */
  stopShortcut?: boolean
  ref?: Ref<ComposerHandle>
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const repos = useRepos()
  const labels = useSessionLabels()

  // Delegated subagents work in their parent's folders, so they inherit its repos.
  const linkedRepos = labels.get(session.parentId ?? session.id)?.repos

  const mentions = useMemo(
    () => ({
      providerId: session.model.provider,
      folders: mentionFoldersFromRepos(repos, linkedRepos ?? []),
    }),
    [session.model.provider, repos, linkedRepos]
  )

  // A session keeps its provider; only that provider's models are offered.
  const allOptions = toModelOptions(providers ?? [])

  const options = allOptions.filter(
    (option) => option.providerId === session.model.provider
  )

  const busy = session.status === "running" || session.status === "waiting"

  // A quick chat has one access level, and its model can't be steered.
  const quickChat =
    providerKind(providers, session.model.provider) === "quick_chat"

  const saved = useAtomValue(quickChat ? lastQuickChatModelAtom : lastModelAtom)

  const defaultModel = resolveDraftModel(
    allOptions.filter(
      (option) =>
        providerKind(providers, option.providerId) ===
        (quickChat ? "quick_chat" : "agent")
    ),
    saved
  )

  const drafts = useDrafts()
  const { schedule, cancel } = useSaveDraft()
  const draftId = draftIds.reply(session.id)
  const draft = drafts.byId?.get(draftId)

  const call = useSessionCall(onError)
  const wake = useWakeOnReply(session.id)
  const archived = labels.get(session.id)?.archived === true

  const send = async (
    text: string,
    attachments: AttachmentId[],
    delivery: Delivery
  ) => {
    if (!connection) return false

    wake()

    const sent = await call(
      connection.client.send({
        id: session.id,
        prompt: { text, attachments },
        delivery,
      })
    )

    // Replying brings an archived session back, and uses up its draft.
    if (sent) {
      cancel()
      drafts.remove(draftId)
      if (archived)
        void callSessions(
          connection.app.archive({ id: session.id, archived: false })
        )
    }

    return sent
  }

  const stop = () => {
    if (connection) void call(connection.client.stop({ id: session.id }))
  }

  return (
    <>
      {busy && stopShortcut ? <StopAgentShortcut onStop={stop} /> : null}
      <MessageComposer
        ref={ref}
        // Opening a chat puts the cursor in its message box.
        autoFocus={autoFocus}
        // Starts again once the drafts load, with this chat's reply draft.
        key={drafts.byId === null ? "loading" : "loaded"}
        initial={draft}
        onEdit={(edit) =>
          schedule(draftId, {
            sessionId: session.id,
            title: null,
            ...edit,
            model: null,
            access: null,
            tags: [],
            notes: "",
            pinned: false,
            repoIds: [],
            worktrees: false,
            userSet: [],
            schedule: null,
          })
        }
        placeholder={busy && !quickChat ? "Steer the agent…" : "Reply…"}
        disabled={!connection}
        running={busy}
        // Changing these is for this chat only; new chats keep their defaults.
        trailingControls={
          <>
            {quickChat ? null : (
              <AccessPicker
                levels={supportedAccess(providers, session.model.provider)}
                value={session.access}
                disabled={!connection}
                onChange={(access) => {
                  if (connection)
                    void call(
                      connection.client.update({ id: session.id, access })
                    )
                }}
              />
            )}
            <PlanUsageButton
              provider={providers?.find(
                (item) => item.id === session.model.provider
              )}
              model={session.model.model}
            />
            <ModelPicker
              options={options}
              value={session.model}
              defaultModel={defaultModel}
              disabled={!connection}
              onChange={(model) => {
                if (connection)
                  void call(connection.client.update({ id: session.id, model }))
              }}
            />
          </>
        }
        onStop={stop}
        history={history}
        mentions={mentions}
        onSend={(text, attachments) => send(text, attachments, "steer")}
        onQueue={(text, attachments) => send(text, attachments, "queue")}
      />
    </>
  )
}
