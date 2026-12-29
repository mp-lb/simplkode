import {
  draftRef,
  type DraftContent,
  type DraftSchedule,
} from "@mp-lb/simplkode-app"
import type {
  Access,
  ModelChoice,
  Prompt,
  SessionId,
} from "@mp-lb/simplkode-sessions"
import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { PenLine } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useRepos } from "../repos/useRepos"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { AccessPicker } from "./access/AccessPicker"
import { ComputerPicker } from "./ComputerPicker"
import { lastAccessAtom } from "./access/lastAccessAtom"
import { supportedAccess } from "./access/supportedAccess"
import { mentionFoldersFromRepos } from "./composer/mentions/mentionFoldersFromRepos"
import type { ComposerHandle } from "./composer/ComposerHandle"
import { MessageComposer } from "./composer/MessageComposer"
import { SaveDefaultsBanner } from "./SaveDefaultsBanner"
import { useProviders } from "./data/useProviders"
import { DraftHeader } from "./drafts/DraftHeader"
import { draftIds } from "./drafts/draftIds"
import { startsDraft } from "./drafts/startsDraft"
import { useDeleteDraft } from "./drafts/useDeleteDraft"
import { useDrafts } from "./drafts/useDrafts"
import { useSaveDraft } from "./drafts/useSaveDraft"
import { DraftFootnotes } from "./draftSetup/DraftFootnotes"
import type { DraftSetup } from "./draftSetup/DraftSetup"
import { inheritedFilterSetup } from "./draftSetup/inheritedFilterSetup"
import { isUserSet } from "./draftSetup/isUserSet"
import { OrganizerNotice } from "./draftSetup/OrganizerNotice"
import { PreparingCard } from "./draftSetup/PreparingCard"
import { setByUser } from "./draftSetup/setByUser"
import { toDraftSetup } from "./draftSetup/toDraftSetup"
import { useDraftSetup } from "./draftSetup/useDraftSetup"
import { providerKind } from "./kind/providerKind"
import { QuickChatChip } from "./kind/QuickChatChip"
import { quickChatLabel } from "./kind/quickChatLabel"
import { quickChatRequestedAtom } from "./kind/quickChatRequestedAtom"
import { ModelPicker } from "./model/ModelPicker"
import { lastQuickChatModelAtom } from "./model/lastQuickChatModelAtom"
import { lastModelAtom } from "./model/lastModelAtom"
import { modelChoiceKey } from "./model/modelChoiceKey"
import {
  resolveConfiguration,
  sameConfiguration,
} from "./model/modelConfiguration"
import { resolveDraftModel } from "./model/resolveDraftModel"
import { toModelOptions } from "./model/toModelOptions"
import { SetupJobCard } from "./kickoff/SetupJobCard"
import { showsProgress } from "./kickoff/showsProgress"
import { useKickoffs } from "./kickoff/useKickoffs"
import { DraftRepos } from "./repos/DraftRepos"
import { DraftTags } from "./tags/DraftTags"
import { useAllTags } from "./tags/useAllTags"
import { ScheduleBanner } from "./schedules/ScheduleBanner"
import { tagFilterAtom } from "./sidebar/tagFilterAtom"
import { useNow } from "./sidebar/useNow"
import { dueAt } from "./schedules/dueAt"
import { openDialogAtom } from "../toolbar/openDialogAtom"

// Kicking off makes every field the user's.
const confirmAll = (setup: DraftSetup, label: string) =>
  (["tags", "repos", "worktrees", "model", "notes"] as const).reduce(
    (owned, field) => setByUser(owned, field, {}),
    setByUser(setup, "label", { label })
  )

/**
 * A new chat being set up: its label, repos, tags and message. Its first
 * edit makes it a draft, kept until its session starts. As the message is
 * written, the organizer picks the label, repos, tags, worktrees, model
 * and notes the user hasn't set (greyed until they take them over, except
 * the model and notes, which just appear; notes only when the user's
 * instructions ask for them). This is preparation. A chat needs a label:
 * until it has one, the button says "Prepare", and clicking it waits for
 * preparation to catch up ("Preparing"), then asks for a label in the
 * label field if there's still none. With a label it says "Launch", and
 * launches. While preparation is under way, a card shimmers behind the
 * form. A quick chat isn't prepared: unless the user names it, its
 * label is the start of its message, so it's always ready to launch.
 * Deleting it (even mid kick-off, which stops it) leaves an
 * empty new chat.
 * Then the draft locks and the kick-off shows under it: its repos get
 * ready, and only then does the session start; once it has, this opens
 * it. The access level is always the user's own pick, never the
 * organizer's. A model or access level that differs from the stored
 * default offers to become it. A scheduled draft is tinted, as edits to
 * it stick for every time it comes back, and launching it keeps it for its
 * next time rather than deleting it.
 */
export function DraftComposer({
  draftId,
  onDraftCreated,
  onStarted,
  onCleared,
}: {
  draftId: string | null
  onDraftCreated: (id: string) => void
  onStarted: (id: SessionId) => void
  /** Called after the draft is cleared, to open an empty new chat. */
  onCleared: () => void
}) {
  const connection = useSessionsConnection()
  const providers = useProviders()
  const repos = useRepos()
  const allTags = useAllTags()
  const tagFilter = useAtomValue(tagFilterAtom)
  const drafts = useDrafts()
  const kickoffs = useKickoffs()
  const removeDraft = useDeleteDraft()
  const { schedule: queueSave, flush } = useSaveDraft()
  const options = toModelOptions(providers ?? [])
  const [lastModel, setLastModel] = useAtom(lastModelAtom)
  const [lastAccess, setLastAccess] = useAtom(lastAccessAtom)

  const [lastQuickChatModel, setLastQuickChatModel] = useAtom(
    lastQuickChatModelAtom
  )

  const setOpenDialog = useSetAtom(openDialogAtom)

  const [quickChatRequested, setQuickChatRequested] = useAtom(
    quickChatRequestedAtom
  )

  // Its id from the first edit, without waiting for the parent to re-render.
  const id = useRef(draftId)

  const [saved] = useState(() =>
    draftId ? drafts.byId?.get(draftId) : undefined
  )

  const [initialSetup] = useState(() =>
    saved
      ? toDraftSetup(saved)
      : inheritedFilterSetup(tagFilter, repos, new Set(allTags))
  )

  // The content saved so far; read only when saving.
  const content = useRef<DraftContent>({
    sessionId: null,
    title: initialSetup.label,
    text: saved?.text ?? "",
    attachments: saved?.attachments ?? [],
    model: initialSetup.model,
    access: saved?.access ?? null,
    tags: initialSetup.tags,
    notes: initialSetup.notes,
    pinned: saved?.pinned ?? false,
    repoIds: initialSetup.repoIds,
    worktrees: initialSetup.worktrees,
    userSet: initialSetup.userSet,
    schedule: saved?.schedule ?? null,
  })

  const [text, setText] = useState(saved?.text ?? "")

  const [pinned, setPinned] = useState(saved?.pinned ?? false)

  const [schedule, setSchedule] = useState<DraftSchedule | null>(
    saved?.schedule ?? null
  )

  // What the server keeps, live.
  const live = draftId ? drafts.byId?.get(draftId) : undefined
  const lastLaunchedAt = live?.lastLaunchedAt ?? null
  const createdBy = live?.createdBy ?? null

  const origin =
    draftId && createdBy
      ? {
          createdBy,
          draftRef: draftRef(draftId),
        }
      : null

  const now = useNow((now) => {
    const at = schedule ? dueAt({ schedule, lastLaunchedAt }) : null
    return at !== null && at > now ? at : null
  })

  const [labelMissing, setLabelMissing] = useState(false)
  const labelRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<ComposerHandle>(null)

  const [pickedAccess, setPickedAccess] = useState(saved?.access ?? null)

  const saveEdit = (change: Partial<DraftContent>) => {
    content.current = { ...content.current, ...change }

    if (id.current === null) {
      if (!startsDraft(content.current)) return
      id.current = draftIds.newChat()
      onDraftCreated(id.current)
    }

    queueSave(id.current, content.current)
  }

  // This draft's kick-off, if it has one: while there is, the draft is
  // locked. Kicking off needs a draft, so by then the parent has its id.
  const key = draftId
  const job = key ? kickoffs.jobs.get(key) : undefined
  const { watch, dismiss } = kickoffs

  const { setup, current, change, organizer } = useDraftSetup({
    initial: initialSetup,
    text,
    locked: job !== undefined,
    // A quick chat isn't prepared: its label is the start of its message.
    organize: (setup) =>
      providerKind(providers, setup.model?.provider ?? null) !== "quick_chat",
    save: saveEdit,
  })

  // An agent or a quick chat, by its model's provider. Each offers only its
  // own models and has its own default.
  const ofKind = (kind: "agent" | "quick_chat") =>
    options.filter(
      (option) => providerKind(providers, option.providerId) === kind
    )

  const quickChat =
    providerKind(providers, setup.model?.provider ?? null) === "quick_chat"

  const kindOptions = ofKind(quickChat ? "quick_chat" : "agent")
  const kindDefault = quickChat ? lastQuickChatModel : lastModel
  // The organizer picks a model by name only. Keep its saved settings when
  // it picks the default.

  const organizedDefault =
    setup.model &&
    kindDefault &&
    !isUserSet(setup, "model") &&
    modelChoiceKey(setup.model) === modelChoiceKey(kindDefault)

  const model = resolveDraftModel(
    kindOptions,
    organizedDefault ? kindDefault : (setup.model ?? kindDefault)
  )

  // Unless the user names it, a quick chat is labelled by its message.
  const labelOf = (setup: DraftSetup, text: string) =>
    quickChat && !isUserSet(setup, "label") ? quickChatLabel(text) : setup.label

  const label = labelOf(setup, text)

  // A quick chat takes its default model (with no API key yet, the
  // integrations ask for one) and drops the repos, as it has none. An agent
  // goes back to the organizer's picks.
  const setQuickChat = (next: boolean) => {
    if (!next)
      return change((current) => ({
        ...current,
        model: null,
        userSet: current.userSet.filter(
          (field) =>
            field !== "model" && field !== "repos" && field !== "worktrees"
        ),
      }))

    const choice = resolveDraftModel(ofKind("quick_chat"), lastQuickChatModel)
    if (!choice) return setOpenDialog("draftQuickChatSetup")
    change((current) =>
      setByUser(
        setByUser(setByUser(current, "model", { model: choice }), "repos", {
          repoIds: [],
        }),
        "worktrees",
        { worktrees: false }
      )
    )
  }

  const mentions = useMemo(
    () => ({
      providerId: model?.provider ?? null,
      folders: mentionFoldersFromRepos(repos, setup.repoIds),
    }),
    [model?.provider, repos, setup.repoIds]
  )

  const levels = supportedAccess(providers, model?.provider ?? null)
  const wanted = pickedAccess ?? lastAccess
  const access = levels.includes(wanted) ? wanted : levels[0]!

  // A model or access level that differs from the stored default offers
  // to become it, so changing it (by the user or the organizer) is
  // noticeable and reversible with one click.
  const defaultModel = resolveDraftModel(kindOptions, kindDefault)

  const configuration = resolveConfiguration(model, kindOptions)

  const modelCustomized = !sameConfiguration(
    configuration,
    resolveConfiguration(defaultModel, kindOptions)
  )

  // Quick chats have one access level.
  const accessCustomized = !quickChat && access !== lastAccess
  const showSaveDefaults = modelCustomized || accessCustomized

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
      labels: { tags: final.tags, notes: final.notes, pinned },
    })
  }

  useEffect(() => (key ? watch(key) : undefined), [key, watch])

  // Asked for a new quick chat: once the providers are known, become one.
  useEffect(() => {
    if (!quickChatRequested || providers === null) return
    setQuickChatRequested(false)
    if (!quickChat) setQuickChat(true)
    // Runs on the request; `quickChat` and `setQuickChat` are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickChatRequested, providers])

  // An empty form isn't a draft: there's nothing to delete until it is.
  const deleteDraft = draftId ? () => removeDraft(draftId) : undefined

  // Deleted, here or anywhere else (say, the job center), it gives way to
  // an empty new chat.
  const deleted = draftId !== null && drafts.deleted.has(draftId)
  useEffect(() => {
    if (deleted) onCleared()
  }, [deleted, onCleared])

  // Once its session has started, it opens.
  useEffect(() => {
    if (key && job?.phase === "started" && job.session) {
      dismiss(key)
      onStarted(job.session)
    }
  }, [key, job, dismiss, onStarted])

  const preparing = job === undefined && organizer.calling

  return (
    <>
      <div
        className={cn(
          "relative isolate flex min-w-0 flex-col gap-4",
          schedule &&
            "-mx-4 rounded-xl border border-scheduled/40 bg-scheduled/5 p-4"
        )}
      >
        <PreparingCard active={preparing} hug={schedule !== null} />
        {schedule ? (
          <ScheduleBanner
            schedule={schedule}
            lastLaunchedAt={lastLaunchedAt}
            now={now}
          />
        ) : null}
        <DraftHeader
          label={label}
          labelSuggested={!isUserSet(setup, "label")}
          labelMissing={labelMissing}
          labelRef={labelRef}
          onLabelChange={(label) => {
            setLabelMissing(false)
            change((current) => setByUser(current, "label", { label }))
          }}
          onLabelSubmit={() => composerRef.current?.submit()}
          notes={setup.notes}
          pinned={pinned}
          schedule={schedule}
          onScheduleChange={(next) => {
            setSchedule(next)
            saveEdit({ schedule: next })
          }}
          quickChat={quickChat}
          onQuickChatChange={setQuickChat}
          onChange={({ notes, pinned }) => {
            if (notes !== undefined)
              change((current) => setByUser(current, "notes", { notes }))

            if (pinned !== undefined) {
              setPinned(pinned)
              saveEdit({ pinned })
            }
          }}
          onClear={deleteDraft}
          origin={origin}
          locked={job !== undefined}
        />
        {/* Locked while it's kicked off: a fieldset disables every control in it. */}
        <fieldset
          disabled={job !== undefined}
          className="flex min-w-0 flex-col gap-4"
        >
          {quickChat ? (
            <QuickChatChip />
          ) : (
            <DraftRepos
              selection={setup}
              reposSuggested={!isUserSet(setup, "repos")}
              worktreesSuggested={!isUserSet(setup, "worktrees")}
              onRepoIdsChange={(repoIds) =>
                change((current) => setByUser(current, "repos", { repoIds }))
              }
              onWorktreesChange={(worktrees) =>
                change((current) =>
                  setByUser(current, "worktrees", { worktrees })
                )
              }
            />
          )}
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
            ref={composerRef}
            autoFocus
            initial={{
              text: saved?.text ?? "",
              attachments: saved?.attachments ?? [],
            }}
            placeholder={
              !connection || !providers
                ? "Connecting to the local server…"
                : !model
                  ? "No agent is ready. Check that Claude or Codex is installed."
                  : quickChat
                    ? "Ask anything"
                    : "What should we work on?"
            }
            disabled={!connection || !model || job !== undefined}
            mentions={mentions}
            // Clicked without a label, it waits on preparation as it sends.
            sendLabel={label?.trim() ? "Launch" : "Prepare"}
            sendIcon={label?.trim() ? undefined : PenLine}
            sendingLabel="Preparing"
            trailingControls={
              <>
                <ComputerPicker />
                {quickChat ? null : (
                  <AccessPicker
                    levels={levels}
                    value={access}
                    onChange={(level: Access) => {
                      setPickedAccess(level)
                      saveEdit({ access: level })
                    }}
                  />
                )}
                <ModelPicker
                  options={kindOptions}
                  value={model}
                  defaultModel={defaultModel}
                  onChange={(choice: ModelChoice) =>
                    change((current) =>
                      setByUser(current, "model", { model: choice })
                    )
                  }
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

              // "Prepare": wait for preparation to pick a label, which turns
              // the button into "Launch"; ask for one if it can't.
              if (!labelOf(current(), text)?.trim()) {
                await organizer.settle()

                if (!labelOf(current(), text)?.trim()) {
                  setLabelMissing(true)
                  labelRef.current?.focus()
                }

                return false
              }

              kickOffWith(labelOf(current(), text)!.trim(), {
                text,
                attachments,
              })

              return false
            }}
          />
          <DraftFootnotes />
          {showSaveDefaults ? (
            <SaveDefaultsBanner
              onSave={() => {
                if (configuration)
                  (quickChat ? setLastQuickChatModel : setLastModel)(
                    configuration
                  )
                if (!quickChat) setLastAccess(access)
              }}
            />
          ) : null}
        </fieldset>
      </div>
      {key && job && deleteDraft && showsProgress(job) ? (
        <SetupJobCard
          job={job}
          onCancel={() => kickoffs.cancel(key)}
          onDelete={deleteDraft}
          onEdit={() => dismiss(key)}
          onRetry={() => kickoffs.kickOff(key, job.input)}
        />
      ) : null}
    </>
  )
}
