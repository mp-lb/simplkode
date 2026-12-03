import type { DraftContent } from "@mp-lb/simplcode-app"
import type {
  Access,
  ModelChoice,
  Prompt,
  SessionId,
} from "@mp-lb/simplcode-sessions"
import { useAtom } from "jotai"
import { useEffect, useRef, useState } from "react"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { lastAccessAtom } from "./access/lastAccessAtom"
import { supportedAccess } from "./access/supportedAccess"
import { MessageComposer } from "./composer/MessageComposer"
import { SaveDefaultsBanner } from "./SaveDefaultsBanner"
import { useProviders } from "./data/useProviders"
import { DraftHeader } from "./drafts/DraftHeader"
import { draftIds } from "./drafts/draftIds"
import { useDrafts } from "./drafts/useDrafts"
import { useSaveDraft } from "./drafts/useSaveDraft"
import { DraftFootnotes } from "./draftSetup/DraftFootnotes"
import type { DraftSetup } from "./draftSetup/DraftSetup"
import { isUserSet } from "./draftSetup/isUserSet"
import { needsConfirming } from "./draftSetup/needsConfirming"
import { OrganizerNotice } from "./draftSetup/OrganizerNotice"
import { setByUser } from "./draftSetup/setByUser"
import { useDraftSetup } from "./draftSetup/useDraftSetup"
import { ModelPicker } from "./model/ModelPicker"
import { lastModelAtom } from "./model/lastModelAtom"
import { resolveDraftModel } from "./model/resolveDraftModel"
import { toModelOptions } from "./model/toModelOptions"
import { KickoffConfirmDialog } from "./kickoff/KickoffConfirmDialog"
import { SetupJobCard } from "./kickoff/SetupJobCard"
import { useKickoffs } from "./kickoff/useKickoffs"
import { DraftRepos } from "./repos/DraftRepos"
import { DraftTags } from "./tags/DraftTags"

// Confirming a kick-off makes every field the user's.
const confirmAll = (setup: DraftSetup, label: string) =>
  (["tags", "repos", "worktrees"] as const).reduce(
    (owned, field) => setByUser(owned, field, {}),
    setByUser(setup, "label", { label })
  )

/**
 * A new chat being set up: its label, repos, tags and message. Its first
 * edit makes it a draft, kept until its session starts. As the message is
 * written, the organizer picks the label, repos, tags and worktrees the
 * user hasn't set (greyed until they take them over). Kicking off waits
 * for the organizer to catch up, then asks to confirm what it picked (and
 * for a label, if there's none), unless the user set everything. Then the
 * draft locks and the kick-off shows under it: its repos get ready, and
 * only then does the session start; once it has, this opens it. A model
 * or access level picked here is kept with the draft, and becomes the
 * default for new chats only if the user says so.
 */
export function DraftComposer({
  draftId,
  onDraftCreated,
  onStarted,
}: {
  draftId: string | null
  onDraftCreated: (id: string) => void
  onStarted: (id: SessionId) => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const drafts = useDrafts()
  const kickoffs = useKickoffs()
  const { schedule, flush } = useSaveDraft()
  const options = toModelOptions(providers ?? [])
  const [lastModel, setLastModel] = useAtom(lastModelAtom)
  const [lastAccess, setLastAccess] = useAtom(lastAccessAtom)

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
    userSet: saved?.userSet ?? [],
  })

  const [text, setText] = useState(saved?.text ?? "")

  const [notesAndPin, setNotesAndPin] = useState(() => ({
    notes: saved?.notes ?? "",
    pinned: saved?.pinned ?? false,
  }))

  // The prompt being confirmed before kicking off, if any.
  const [confirming, setConfirming] = useState<Prompt | null>(null)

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

  // This draft's kick-off, if it has one: while there is, the draft is
  // locked. Kicking off needs a draft, so by then the parent has its id.
  const key = draftId
  const job = key ? kickoffs.jobs.get(key) : undefined
  const { watch, dismiss } = kickoffs

  const { setup, current, change, organizer } = useDraftSetup({
    saved,
    text,
    locked: job !== undefined,
    save: saveEdit,
  })

  const kickOffWith = (label: string, prompt: Prompt) => {
    if (!model || id.current === null) return
    const final = confirmAll(current(), label)
    change(() => final)
    flush()
    kickoffs.kickOff(id.current, {
      prompt,
      model,
      access,
      label,
      repos: { repoIds: final.repoIds, worktrees: final.worktrees },
      labels: { tags: final.tags, ...notesAndPin },
    })
  }

  useEffect(() => (key ? watch(key) : undefined), [key, watch])

  // Once its session has started, it opens.
  useEffect(() => {
    if (key && job?.phase === "started" && job.session) {
      dismiss(key)
      onStarted(job.session)
    }
  }, [key, job, dismiss, onStarted])

  // A model or access level picked here is for this chat; this offers to
  // keep it for future chats too.
  const [offerDefaults, setOfferDefaults] = useState(false)

  return (
    <>
      {/* Locked while it's kicked off: a fieldset disables every control in it. */}
      <fieldset disabled={job !== undefined} className="contents">
        <DraftHeader
          label={setup.label}
          labelSuggested={!isUserSet(setup, "label")}
          organizing={organizer.busy}
          onLabelChange={(label) =>
            change((current) => setByUser(current, "label", { label }))
          }
          notes={notesAndPin.notes}
          pinned={notesAndPin.pinned}
          onChange={(change) => {
            setNotesAndPin((current) => ({ ...current, ...change }))
            saveEdit(change)
          }}
        />
        <DraftRepos
          selection={setup}
          reposSuggested={!isUserSet(setup, "repos")}
          worktreesSuggested={!isUserSet(setup, "worktrees")}
          onRepoIdsChange={(repoIds) =>
            change((current) => setByUser(current, "repos", { repoIds }))
          }
          onWorktreesChange={(worktrees) =>
            change((current) => setByUser(current, "worktrees", { worktrees }))
          }
        />
        <DraftTags
          tags={setup.tags}
          suggested={!isUserSet(setup, "tags")}
          onChange={(tags) =>
            change((current) => setByUser(current, "tags", { tags }))
          }
        />
        {organizer.failure ? (
          <OrganizerNotice reason={organizer.failure.reason} />
        ) : null}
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
          disabled={!connection || !model || job !== undefined}
          sendLabel="Kick off"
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
          onEdit={(edit) => {
            setText(edit.text)
            saveEdit(edit)
          }}
          onSend={async (text, attachments) => {
            if (!connection || !model || id.current === null) return false

            // The draft keeps what was typed until its session starts.
            flush()
            await organizer.settle()
            const prompt = { text, attachments }
            const ready = current()

            if (needsConfirming(ready)) setConfirming(prompt)
            else kickOffWith(ready.label ?? "", prompt)

            return false
          }}
        />
        <DraftFootnotes />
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
      </fieldset>
      {confirming ? (
        <KickoffConfirmDialog
          setup={setup}
          onCancel={() => setConfirming(null)}
          onConfirm={(label) => {
            kickOffWith(label, confirming)
            setConfirming(null)
          }}
        />
      ) : null}
      {key && job ? (
        <SetupJobCard
          job={job}
          onCancel={() => kickoffs.cancel(key)}
          onEdit={() => dismiss(key)}
          onRetry={() => kickoffs.kickOff(key, job.input)}
        />
      ) : null}
    </>
  )
}
