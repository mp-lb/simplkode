import type { DraftContent, SessionRepo } from "@mp-lb/simplcode-app"
import type { Access, ModelChoice, SessionId } from "@mp-lb/simplcode-sessions"
import { useAtom, useSetAtom } from "jotai"
import { useRef, useState } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { lastAccessAtom } from "./access/lastAccessAtom"
import { supportedAccess } from "./access/supportedAccess"
import { MessageComposer } from "./composer/MessageComposer"
import { SaveDefaultsBanner } from "./SaveDefaultsBanner"
import { useProviders } from "./data/useProviders"
import { DraftHeader, type DraftLabels } from "./drafts/DraftHeader"
import { draftIds } from "./drafts/draftIds"
import { useDrafts } from "./drafts/useDrafts"
import { useSaveDraft } from "./drafts/useSaveDraft"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelAtom } from "./model/lastModelAtom"
import { resolveDraftModel } from "./model/resolveDraftModel"
import { toModelOptions } from "./model/toModelOptions"
import { DraftRepos } from "./repos/DraftRepos"
import { lastReposAtom, type RepoSelection } from "./repos/lastReposAtom"
import { startWithRepos } from "./repos/startWithRepos"

/**
 * A new chat's heading, repos and composer. Its first edit makes it a draft,
 * kept until it's sent; sending it gets its repos ready (making worktrees if
 * asked), starts the session with instructions saying where they are, then
 * gives it the draft's tags, notes, pin and repos. A model or access level picked here is kept with the
 * draft, and becomes the default for new chats only if the user says so;
 * otherwise it sends with the defaults.
 */
export function DraftComposer({
  draftId,
  onDraftCreated,
  onStarted,
  onError,
}: {
  draftId: string | null
  onDraftCreated: (id: string) => void
  onStarted: (id: SessionId) => void
  onError: (message: string | null) => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const drafts = useDrafts()
  const { schedule, cancel } = useSaveDraft()
  const options = toModelOptions(providers ?? [])
  const [lastModel, setLastModel] = useAtom(lastModelAtom)
  const [lastAccess, setLastAccess] = useAtom(lastAccessAtom)
  const setLastRepos = useSetAtom(lastReposAtom)

  // Its id from the first edit, without waiting for the parent to re-render.
  const id = useRef(draftId)

  const [saved] = useState(() =>
    draftId ? drafts.byId?.get(draftId) : undefined
  )

  // The content saved so far; read only when saving.
  const content = useRef<DraftContent>({
    sessionId: null,
    title: saved?.title ?? null,
    text: saved?.text ?? "",
    attachments: saved?.attachments ?? [],
    model: saved?.model ?? null,
    access: saved?.access ?? null,
    tags: saved?.tags ?? [],
    notes: saved?.notes ?? "",
    pinned: saved?.pinned ?? false,
    repoIds: saved?.repoIds ?? [],
    worktrees: saved?.worktrees ?? false,
  })

  const [repos, setRepos] = useState<RepoSelection>(() => ({
    repoIds: saved?.repoIds ?? [],
    worktrees: saved?.worktrees ?? false,
  }))

  const [labels, setLabels] = useState<DraftLabels>(() => ({
    tags: saved?.tags ?? [],
    notes: saved?.notes ?? "",
    pinned: saved?.pinned ?? false,
  }))

  const [picked, setPicked] = useState({
    model: saved?.model ?? null,
    access: saved?.access ?? null,
  })

  const model = resolveDraftModel(options, picked.model ?? lastModel)
  const levels = supportedAccess(providers, model?.provider ?? null)
  const wanted = picked.access ?? lastAccess
  const access = levels.includes(wanted) ? wanted : levels[0]!

  const saveEdit = (change: Partial<DraftContent>) => {
    content.current = { ...content.current, ...change }

    if (id.current === null) {
      id.current = draftIds.newChat()
      onDraftCreated(id.current)
    }

    schedule(id.current, content.current)
  }

  // The new chat gets the draft's labels once it exists.
  const applyLabels = (
    session: SessionId,
    { tags, notes, pinned }: DraftLabels,
    sessionRepos: ReadonlyArray<SessionRepo>
  ) => {
    if (!connection) return
    const { app } = connection

    if (sessionRepos.length > 0)
      void callSessions(app.setRepos({ id: session, repos: sessionRepos }))
    if (tags.length > 0) void callSessions(app.setTags({ id: session, tags }))
    if (notes.trim() !== "")
      void callSessions(app.setNotes({ id: session, notes }))
    if (pinned) void callSessions(app.pin({ id: session, pinned: true }))
  }

  // A model or access level picked here is for this chat; this offers to
  // keep it for future chats too.
  const [offerDefaults, setOfferDefaults] = useState(false)

  return (
    <>
      <DraftHeader
        labels={labels}
        onChange={(change) => {
          setLabels((current) => ({ ...current, ...change }))
          saveEdit(change)
        }}
      />
      <DraftRepos
        selection={repos}
        onChange={(selection) => {
          setRepos(selection)
          saveEdit(selection)
        }}
      />
      <MessageComposer
        autoFocus
        initial={{
          text: saved?.text ?? "",
          attachments: saved?.attachments ?? [],
        }}
        placeholder={
          !connection || !providers
            ? "Connecting to the local server…"
            : !model
              ? "No agent is ready. Check that Claude is installed."
              : "What should we work on?"
        }
        disabled={!connection || !model}
        trailingControls={
          <>
            <AccessPicker
              levels={levels}
              value={access}
              onChange={(level: Access) => {
                setPicked((current) => ({ ...current, access: level }))
                saveEdit({ access: level })
                setOfferDefaults(true)
              }}
            />
            <ModelPicker
              options={options}
              value={model}
              onChange={(choice: ModelChoice) => {
                setPicked((current) => ({ ...current, model: choice }))
                saveEdit({ model: choice })
                setOfferDefaults(true)
              }}
            />
          </>
        }
        onEdit={(edit) => saveEdit(edit)}
        onSend={async (text, attachments) => {
          if (!connection || !model) return false

          onError(null)

          const result = await startWithRepos(connection, {
            prompt: { text, attachments },
            model,
            access,
            repos,
          })

          if (!result.ok) {
            onError(result.message)

            return false
          }

          cancel()
          if (id.current) drafts.remove(id.current)
          if (repos.repoIds.length > 0) setLastRepos(repos)
          applyLabels(result.value.session, content.current, result.value.repos)
          onStarted(result.value.session)

          return true
        }}
      />
      {offerDefaults ? (
        <SaveDefaultsBanner
          onSave={() => {
            if (model) setLastModel(model)
            setLastAccess(access)
            setOfferDefaults(false)
          }}
          onDismiss={() => setOfferDefaults(false)}
        />
      ) : null}
    </>
  )
}
