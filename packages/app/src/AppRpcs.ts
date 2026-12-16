import { ModelChoice, SessionId } from "@mp-lb/simplkode-sessions";
import * as Rpc from "effect/rpc/Rpc";
import * as RpcGroup from "effect/rpc/RpcGroup";
import * as Schema from "effect/Schema";
import { AppSettings } from "./AppSettings.ts";
import { DataExport } from "./DataExport.ts";
import { FileMatch } from "./FileMatch.ts";
import { FleetState } from "./FleetState.ts";
import { FoundRepos } from "./FoundRepo.ts";
import { GitCallError } from "./GitCallError.ts";
import { GitRepoResult } from "./GitRepoResult.ts";
import { GitRepoStatus } from "./GitRepoStatus.ts";
import { GitTarget } from "./GitTarget.ts";
import { InspectedRepoPath } from "./InspectedRepoPath.ts";
import { Integration } from "./Integration.ts";
import { IntegrationAction } from "./IntegrationAction.ts";
import { IntegrationEvent } from "./IntegrationEvent.ts";
import { IntegrationId } from "./IntegrationId.ts";
import { Job } from "./Job.ts";
import { JobId } from "./JobId.ts";
import { MachineStats } from "./MachineStats.ts";
import { Draft, DraftContent } from "./Draft.ts";
import { DraftOrganization } from "./DraftOrganization.ts";
import { OrganizerError } from "./OrganizerError.ts";
import { Repo, RepoContent } from "./Repo.ts";
import { ChatImportSource } from "./ChatImportSource.ts";
import { ImportableChat } from "./ImportableChat.ts";
import { RepoError } from "./RepoError.ts";
import { RepoId } from "./RepoId.ts";
import { RepoImportPlan } from "./RepoImportPlan.ts";
import { ResolvedRepo } from "./ResolvedRepo.ts";
import { Lock } from "./Lock.ts";
import { LockName } from "./LockName.ts";
import { PinnedTags } from "./PinnedTags.ts";
import { NOTES_MAX_LENGTH, SessionLabels } from "./SessionLabels.ts";
import { SessionRepo } from "./SessionRepo.ts";
import { SyncedSettings } from "./SyncedSettings.ts";
import { SetupEvent } from "./SetupEvent.ts";
import { Worktree } from "./Worktree.ts";
import { WorktreeError } from "./WorktreeError.ts";
import { ZapperAction } from "./ZapperAction.ts";
import { ZapperError } from "./ZapperError.ts";
import { ZapperRepoOverview } from "./ZapperRepoOverview.ts";
import { Tag } from "./Tag.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/**
 * The desktop app's own calls, beside the sessions interface. They keep what
 * the app knows about sessions that the sessions themselves don't need to.
 */
export const AppRpcs = RpcGroup.make(
  /** Every session's labels, re-sent whenever any change. Unlabelled sessions are left out. */
  Rpc.make("labels", {
    success: Schema.Array(SessionLabels),
    stream: true,
  }),
  /**
   * Snoozes a session until `until`, which also unarchives and unpins it.
   * Null wakes it. A `note` replaces the snooze note (empty clears it);
   * without one the note stays as it is.
   */
  Rpc.make("snooze", {
    payload: {
      id: SessionId,
      until: Schema.NullOr(UtcTimestamp),
      note: Schema.optional(
        Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
      ),
    },
  }),
  /** Replaces a session's snooze note without touching the snooze (empty clears it). */
  Rpc.make("setSnoozeNote", {
    payload: {
      id: SessionId,
      note: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
    },
  }),
  /**
   * Archives or unarchives a session. Either way it wakes; archiving also
   * unpins it and starts a job removing its worktrees (see `jobs`), and
   * unarchiving stops that.
   */
  Rpc.make("archive", {
    payload: { id: SessionId, archived: Schema.Boolean },
  }),
  /**
   * This machine's CPU and memory use, every second, and the disk space
   * chats take, measured every few minutes.
   */
  Rpc.make("machineStats", {
    success: MachineStats,
    stream: true,
  }),
  /** The background jobs under way, stuck or recently done, oldest first, re-sent whenever any change. */
  Rpc.make("jobs", {
    success: Schema.Array(Job),
    stream: true,
  }),
  /**
   * Tries a failed job again. With `force`, a worktree cleanup removes
   * worktrees with changes too, and their changes are lost; their branches
   * are always kept.
   */
  Rpc.make("retryJob", {
    payload: { id: JobId, force: Schema.Boolean },
  }),
  /** Gives up on a failed job, leaving what it couldn't do as it is. */
  Rpc.make("dismissJob", {
    payload: { id: JobId },
  }),
  /** Forgets every job that's done, clearing the job history. */
  Rpc.make("clearFinishedJobs", {}),
  /**
   * Starts a job deleting every archived chat, for good: the chat, its
   * history and its folder. Chats still cleaning up are left alone.
   */
  Rpc.make("deleteArchivedChats", {}),
  /** Pins a session to the top, which also wakes and unarchives it, or unpins it. */
  Rpc.make("pin", {
    payload: { id: SessionId, pinned: Schema.Boolean },
  }),
  /** Moves a pinned session to `position` among the pinned (see `pinPosition`). */
  Rpc.make("movePin", {
    payload: { id: SessionId, position: Schema.Finite },
  }),
  /**
   * Renames a tag on every session that has it, archived ones included,
   * and among the pinned tags. Renaming to a tag a session already has
   * merges the two.
   */
  Rpc.make("renameTag", {
    payload: { from: Tag, to: Tag },
  }),
  /**
   * Removes a tag from every session that has it, archived ones included,
   * and from the pinned tags.
   */
  Rpc.make("deleteTag", {
    payload: { tag: Tag },
  }),
  /**
   * This computer's place in the fleet (its account, its link to the relay,
   * the account's other computers and devices), re-sent whenever it changes.
   */
  Rpc.make("fleet", {
    success: FleetState,
    stream: true,
  }),
  /**
   * Signs in to a MAP Lab account in the browser (opened on this computer
   * unless `openBrowser` is false), which joins the fleet; resolves once
   * it's done or failed (see the state's `error`). The state's `signInUrl`
   * is the page to open elsewhere.
   */
  Rpc.make("signIn", {
    payload: { openBrowser: Schema.optional(Schema.Boolean) },
  }),
  /**
   * Finishes a sign-in whose browser is on another machine, with the
   * address the sign-in page came back to; false if it isn't that.
   */
  Rpc.make("finishSignIn", {
    payload: { address: Schema.String },
    success: Schema.Boolean,
  }),
  /** Signs out, which leaves the fleet. */
  Rpc.make("signOut", {}),
  /** Tries reaching a computer again now. */
  Rpc.make("retryComputer", {
    payload: { id: Schema.String },
  }),
  /**
   * Removes a device from the fleet: every computer refuses it from now
   * on, and it has to sign in again (as a new device) to come back.
   */
  Rpc.make("removeDevice", {
    payload: { id: Schema.String },
  }),
  /** The person has seen the new devices' notices. */
  Rpc.make("acknowledgeNewDevices", {}),
  /**
   * Devices another computer removed, passed on so this one refuses them
   * too. Repeats are harmless.
   */
  Rpc.make("forgetDevices", {
    payload: {
      devices: Schema.Array(
        Schema.Struct({ id: Schema.String, key: Schema.String }),
      ),
    },
  }),
  /** The pinned tags, in order, re-sent whenever they change. */
  Rpc.make("readSyncedSettings", { success: SyncedSettings }),
  Rpc.make("syncSettingsNow", {
    success: Schema.Struct({
      online: Schema.Number,
      synced: Schema.Number,
      outdated: Schema.Number,
    }),
  }),
  /**
   * Another computer's synced settings (pinned tags, the organizer's
   * instructions), passed on when one changes there or this computer comes
   * online; this one keeps each that changed more recently than its own.
   */
  Rpc.make("mergeSyncedSettings", {
    payload: { settings: SyncedSettings },
  }),
  /** Every lock, with its holder and queue, re-sent whenever any change. */
  Rpc.make("locks", {
    success: Schema.Array(Lock),
    stream: true,
  }),
  /**
   * Takes a session's claim off a lock: the lock it holds, which goes to the
   * first in the queue (who is woken), or its place in the queue.
   */
  Rpc.make("releaseLock", {
    payload: { name: LockName, sessionId: SessionId },
  }),
  /** Puts a lock's queue in this order; sessions not listed keep their place after those listed. */
  Rpc.make("reorderLockQueue", {
    payload: { name: LockName, sessionIds: Schema.Array(SessionId) },
  }),
  /** Deletes a lock nobody holds or waits for. */
  Rpc.make("deleteLock", {
    payload: { name: LockName },
  }),
  Rpc.make("pinnedTags", {
    success: PinnedTags,
    stream: true,
  }),
  /** Replaces the pinned tags, in order. Duplicates are dropped. */
  Rpc.make("setPinnedTags", {
    payload: { tags: PinnedTags },
  }),
  /** Replaces a session's notes (plain text, up to 500 characters; empty clears them). */
  Rpc.make("setNotes", {
    payload: {
      id: SessionId,
      notes: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
    },
  }),
  /** Marks a session read (now) or unread. */
  Rpc.make("markRead", {
    payload: { id: SessionId, read: Schema.Boolean },
  }),
  /** Replaces a session's tags. Duplicates are dropped; the other labels are left alone. */
  Rpc.make("setTags", {
    payload: { id: SessionId, tags: Schema.Array(Tag) },
  }),
  /**
   * Replaces the repos a session works on. A repo listed twice keeps its
   * first entry; the other labels are left alone.
   */
  Rpc.make("setRepos", {
    payload: { id: SessionId, repos: Schema.Array(SessionRepo) },
  }),
  /**
   * Gets repos ready for the session draft `draftId` starts, reporting
   * each step as it goes: with `worktrees`, gives each repo a worktree
   * (all on one branch name) and runs the repo's setup command in it;
   * otherwise uses their checkouts. Ends with the session's repos and
   * instructions for the agent saying where they are, to pass to `start`.
   * The draft holds the worktrees as they're made, so a launch that fails
   * or is interrupted leaves them with it: launching it again reuses them,
   * and deleting it cleans them up. Ones it holds that this launch doesn't
   * use are cleaned up.
   */
  Rpc.make("prepareSessionRepos", {
    payload: {
      draftId: Schema.NonEmptyString,
      repoIds: Schema.Array(RepoId),
      worktrees: Schema.Boolean,
    },
    success: SetupEvent,
    stream: true,
  }),
  /**
   * Asks the organizer for a new chat's label, tags, repos, whether to
   * work in worktrees, its model and notes, from its message so far. It's given
   * the user's repos, the agents installed, the organizer instructions,
   * the tags in use and the most recent chats, so the label stands apart.
   * Fields the user has set are passed as their values and come back null;
   * the others as null. `previous` is what the organizer picked last time
   * for the fields it still picks (null where it picked nothing), so it
   * tweaks those picks rather than starting over.
   */
  Rpc.make("organizeDraft", {
    payload: {
      text: Schema.String,
      label: Schema.NullOr(Schema.String),
      tags: Schema.NullOr(Schema.Array(Tag)),
      repoIds: Schema.NullOr(Schema.Array(RepoId)),
      worktrees: Schema.NullOr(Schema.Boolean),
      model: Schema.NullOr(ModelChoice),
      notes: Schema.NullOr(Schema.String),
      previous: DraftOrganization,
    },
    success: DraftOrganization,
    error: OrganizerError,
  }),
  /** Every draft, re-sent whenever any changes. */
  Rpc.make("drafts", {
    success: Schema.Array(Draft),
    stream: true,
  }),
  /** Creates or replaces draft `id`. An empty draft (no text, attachments or settings) is deleted. */
  Rpc.make("saveDraft", {
    payload: { id: Schema.NonEmptyString, content: DraftContent },
  }),
  /**
   * Records that a draft just started its chat, which takes over the
   * worktrees it held. A one-off draft is used up and deleted; a scheduled
   * one waits for its next time.
   */
  Rpc.make("markDraftLaunched", {
    payload: { id: Schema.NonEmptyString },
  }),
  /**
   * Deletes a draft. Worktrees it held go to a job cleaning them up, as
   * an archived chat's do (see `jobs`).
   */
  Rpc.make("deleteDraft", {
    payload: { id: Schema.NonEmptyString },
  }),
  /** The app's settings, re-sent whenever they change. */
  Rpc.make("settings", {
    success: AppSettings,
    stream: true,
  }),
  /** Replaces the app's settings. */
  Rpc.make("saveSettings", {
    payload: { settings: AppSettings },
  }),
  /**
   * Every repo with its settings in effect (its `.simplkode/config.yaml`
   * filling what the app leaves empty), re-sent whenever any changes or its
   * file is read again.
   */
  Rpc.make("repos", {
    success: Schema.Array(ResolvedRepo),
    stream: true,
  }),
  /**
   * Reads every repo's `.simplkode/config.yaml` off disk again, re-sending
   * `repos` with what changed.
   */
  Rpc.make("refreshRepos", {}),
  /**
   * Adds a repo, giving it a new id. Fails if its slug is another repo's
   * (ignoring case) or its remote URL doesn't fit its type.
   */
  Rpc.make("createRepo", {
    payload: { content: RepoContent },
    success: Repo,
    error: RepoError,
  }),
  /** Replaces what a repo says, keeping its id. Fails as `createRepo` does, or if there's no such repo. */
  Rpc.make("updateRepo", {
    payload: { id: RepoId, content: RepoContent },
    error: RepoError,
  }),
  /** Pins a repo to the front of the repo list, or unpins it. */
  Rpc.make("pinRepo", {
    payload: { id: RepoId, pinned: Schema.Boolean },
    error: RepoError,
  }),
  /**
   * Every repo with its settings in effect (files read afresh), saying
   * which the app overrides, as a portable copy to save or import elsewhere.
   */
  Rpc.make("exportRepos", {
    success: DataExport,
  }),
  /**
   * Merges exported repos in by slug (ignoring case): adds missing repos and
   * updates changed fields. `prune` also deletes repos the export doesn't
   * have. `dryRun` only says what would change. Gives what changed (or
   * would). Fails as `invalid_import`, changing nothing, if any can't be saved.
   */
  Rpc.make("importRepos", {
    payload: {
      data: DataExport,
      prune: Schema.Boolean,
      dryRun: Schema.Boolean,
    },
    success: RepoImportPlan,
    error: RepoError,
  }),
  /**
   * The repos missing from this machine that can be cloned: their type
   * clones, and nothing is at their local path. Sorted by slug.
   */
  Rpc.make("missingRepos", {
    success: Schema.Array(Repo),
  }),
  /**
   * Clones a repo into its local path, which must not exist yet. Fails as
   * `clone_failed` with Git's reason, or `not_found`.
   */
  Rpc.make("cloneRepo", {
    payload: { id: RepoId },
    error: RepoError,
  }),
  /**
   * What the folder at `localPath` (as the user typed it, `~` allowed) would
   * be added as: read from its `.simplkode/config.yaml`, else its checkout.
   * Says why it can't be when it's missing, unrecognized or already a repo's.
   */
  Rpc.make("inspectRepoPath", {
    payload: { localPath: Schema.NonEmptyString },
    success: InspectedRepoPath,
  }),
  /**
   * Writes a repo's settings (app overrides merged over any existing file) to
   * `<repo>/.simplkode/config.yaml`, without committing, then clears the
   * app's overrides, since the file now holds them.
   */
  Rpc.make("flushRepoConfig", {
    payload: { id: RepoId },
    error: RepoError,
  }),
  /**
   * The folders in the repos folder that aren't repos yet, each with the
   * repo it would be added as (read from its Git origin) or why it can't be.
   */
  Rpc.make("findRepos", {
    success: FoundRepos,
  }),
  /** A repo's linked worktrees, wherever they are. */
  Rpc.make("worktrees", {
    payload: { repoId: RepoId },
    success: Schema.Array(Worktree),
    error: WorktreeError,
  }),
  /**
   * Adds a worktree of a repo at `<worktrees folder>/<repo slug>/<name>`, on
   * a new branch `name` starting from what the repo has checked out.
   */
  Rpc.make("createWorktree", {
    payload: { repoId: RepoId, name: Tag },
    success: Worktree,
    error: WorktreeError,
  }),
  /**
   * Removes one of a repo's worktrees in the worktrees folder, keeping its
   * branch. It refuses one with changes unless `force`, and a locked one.
   */
  Rpc.make("removeWorktree", {
    payload: {
      repoId: RepoId,
      path: Schema.String,
      force: Schema.Boolean,
    },
    error: WorktreeError,
  }),
  /** Opens one of a repo's worktrees in the system's file manager. */
  Rpc.make("openWorktree", {
    payload: { repoId: RepoId, path: Schema.String },
    error: WorktreeError,
  }),
  /** Deletes a repo. */
  Rpc.make("deleteRepo", {
    payload: { id: RepoId },
  }),
  /**
   * Records that session `id` was imported from `source` (such as
   * `t3:<thread id>`), and archives any earlier import of the same source, so
   * importing again replaces the old copy.
   */
  Rpc.make("recordImport", {
    payload: { id: SessionId, source: Schema.NonEmptyString },
  }),
  /** Every integration and how it stands, re-sent whenever any changes. */
  Rpc.make("integrations", {
    success: Schema.Array(Integration),
    stream: true,
  }),
  /**
   * Runs one of an integration's actions, reporting as it goes. Stopping the
   * stream stops the action. Afterwards the integration is checked again,
   * so `integrations` shows how it went.
   */
  Rpc.make("runIntegration", {
    payload: { id: IntegrationId, action: IntegrationAction },
    success: IntegrationEvent,
    stream: true,
  }),
  /** Answers a running action's prompt, such as a sign-in code. */
  Rpc.make("answerIntegration", {
    payload: {
      runId: Schema.String,
      promptId: Schema.String,
      value: Schema.String,
    },
  }),
  /**
   * The chats in another app on this machine (`from`) that can be imported,
   * newest first. Empty when that app isn't installed or can't be read.
   * Import one with the sessions `import` call.
   */
  Rpc.make("importableChats", {
    payload: { from: ChatImportSource },
    success: Schema.Array(ImportableChat),
  }),
  /**
   * Searches files and directories inside `folders` (absolute paths, such as
   * the repos a chat works on) matching `query`, for `@` mentions.
   */
  Rpc.make("searchFiles", {
    payload: {
      folders: Schema.Array(Schema.NonEmptyString),
      query: Schema.String,
      limit: Schema.optional(Schema.Number),
    },
    success: Schema.Array(FileMatch),
  }),
  /**
   * Zapper status, links and tasks for each repo in `sessionId` that has a
   * `zap.yaml` (or `zap.yml`). Empty when the Zapper integration is off.
   */
  Rpc.make("zapperOverview", {
    payload: { sessionId: SessionId },
    success: Schema.Array(ZapperRepoOverview),
  }),
  /** Runs a Zapper service action or task in one of `sessionId`'s repos. */
  Rpc.make("zapperCommand", {
    payload: {
      sessionId: SessionId,
      repoId: RepoId,
      action: ZapperAction,
      target: Schema.optional(Schema.String),
      params: Schema.optional(Schema.Record(Schema.String, Schema.String)),
    },
    error: ZapperError,
  }),
  /** Opens one of a session repo's Zapper links in the system's browser. */
  Rpc.make("zapperOpenLink", {
    payload: {
      sessionId: SessionId,
      repoId: RepoId,
      url: Schema.NonEmptyString,
    },
    error: ZapperError,
  }),
  /** The git status of each targeted repo, in the repos' order. */
  Rpc.make("gitStatus", {
    payload: { target: GitTarget },
    success: Schema.Array(GitRepoStatus),
    error: GitCallError,
  }),
  /**
   * Syncs each targeted repo like VS Code's Sync: with no uncommitted
   * changes, pulls its branch (fast-forward only) and pushes it. A branch
   * with no upstream is published only with `publish`. Sends each repo's
   * result as it finishes.
   */
  Rpc.make("gitSync", {
    payload: { target: GitTarget, publish: Schema.Boolean },
    success: GitRepoResult,
    error: GitCallError,
    stream: true,
  }),
  /**
   * Commits every change in each targeted repo, one at a time, with
   * `message`; gives each repo's result, in the repos' order.
   */
  Rpc.make("gitCommit", {
    payload: { target: GitTarget, message: Schema.NonEmptyString },
    success: Schema.Array(GitRepoResult),
    error: GitCallError,
  }),
);
