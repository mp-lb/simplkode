import { ModelChoice, SessionId } from "@mp-lb/simplcode-sessions";
import * as Rpc from "effect/rpc/Rpc";
import * as RpcGroup from "effect/rpc/RpcGroup";
import * as Schema from "effect/Schema";
import { AppSettings } from "./AppSettings.ts";
import { FileMatch } from "./FileMatch.ts";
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
import { RepoConfigStatus } from "./RepoConfigStatus.ts";
import { RepoError } from "./RepoError.ts";
import { RepoId } from "./RepoId.ts";
import { PinnedTags } from "./PinnedTags.ts";
import { NOTES_MAX_LENGTH, SessionLabels } from "./SessionLabels.ts";
import { SessionRepo } from "./SessionRepo.ts";
import { SetupEvent } from "./SetupEvent.ts";
import { T3Chat } from "./T3Chat.ts";
import { Worktree } from "./Worktree.ts";
import { WorktreeError } from "./WorktreeError.ts";
import { ZapperAction } from "./ZapperAction.ts";
import { ZapperError } from "./ZapperError.ts";
import { ZapperRepoOverview } from "./ZapperRepoOverview.ts";
import { Tag } from "./Tag.ts";
import { QuickChat } from "./quickChats/QuickChat.ts";
import { QuickChatError } from "./quickChats/QuickChatError.ts";
import { QuickChatId } from "./quickChats/QuickChatId.ts";
import { QuickChatModelChoice } from "./quickChats/QuickChatModelChoice.ts";
import { QuickChatProvider } from "./quickChats/QuickChatProvider.ts";
import { QuickChatProviderId } from "./quickChats/QuickChatProviderId.ts";
import { QuickChatSummary } from "./quickChats/QuickChatSummary.ts";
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
  /** Snoozes a session until `until`, which also unarchives and unpins it. Null wakes it. */
  Rpc.make("snooze", {
    payload: { id: SessionId, until: Schema.NullOr(UtcTimestamp) },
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
  /** The background jobs under way or stuck, oldest first, re-sent whenever any change. */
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
  /** The pinned tags, in order, re-sent whenever they change. */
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
   * Gets repos ready for a new session, reporting each step as it goes:
   * with `worktrees`, makes a worktree of each (all on one new branch name)
   * and runs the repo's setup command in it; otherwise uses their checkouts.
   * Ends with the session's repos and instructions for the agent saying
   * where they are, to pass to `start`. If a step fails, or the call is
   * interrupted, the worktrees it made are removed.
   */
  Rpc.make("prepareSessionRepos", {
    payload: { repoIds: Schema.Array(RepoId), worktrees: Schema.Boolean },
    success: SetupEvent,
    stream: true,
  }),
  /**
   * Asks the organizer for a new chat's label, tags, repos, whether to
   * work in worktrees, and its model, from its message so far. It's given
   * the user's repos, the agents installed, the organizer instructions,
   * the tags in use and the most recent chats, so the label stands apart.
   * Fields the user has set are passed as their values and come back null;
   * the others as null.
   */
  Rpc.make("organizeDraft", {
    payload: {
      text: Schema.String,
      label: Schema.NullOr(Schema.String),
      tags: Schema.NullOr(Schema.Array(Tag)),
      repoIds: Schema.NullOr(Schema.Array(RepoId)),
      worktrees: Schema.NullOr(Schema.Boolean),
      model: Schema.NullOr(ModelChoice),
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
   * Records that a scheduled draft was just launched, so it waits for its
   * next time. Does nothing to a one-off draft, which is deleted instead.
   */
  Rpc.make("markDraftLaunched", {
    payload: { id: Schema.NonEmptyString },
  }),
  /** Deletes a draft, as once it's sent. */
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
  /** Every repo, re-sent whenever any changes. */
  Rpc.make("repos", {
    success: Schema.Array(Repo),
    stream: true,
  }),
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
   * What the folder at `localPath` (as the user typed it, `~` allowed) would
   * be added as: read from its `.simplcode/config.yaml`, else its checkout.
   * Says why it can't be when it's missing, unrecognized or already a repo's.
   */
  Rpc.make("inspectRepoPath", {
    payload: { localPath: Schema.NonEmptyString },
    success: InspectedRepoPath,
  }),
  /** Reads a repo's `<repo>/.simplcode/config.yaml` off disk, if present. */
  Rpc.make("repoConfig", {
    payload: { id: RepoId },
    success: RepoConfigStatus,
    error: RepoError,
  }),
  /**
   * Writes a repo's settings (app overrides merged over any existing file) to
   * `<repo>/.simplcode/config.yaml`, without committing.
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
   * The chats in T3 Code on this machine that can be imported, newest first.
   * Empty when T3 Code isn't installed. Import one with the sessions `import` call.
   */
  Rpc.make("t3Chats", {
    success: Schema.Array(T3Chat),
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
  /**
   * Every quick chat provider, whether it has a key and its models,
   * re-sent whenever a key changes.
   */
  Rpc.make("quickChatProviders", {
    success: Schema.Array(QuickChatProvider),
    stream: true,
  }),
  /**
   * Saves a provider's API key, once the provider accepts it by listing its
   * models; null removes it.
   */
  Rpc.make("setQuickChatKey", {
    payload: {
      provider: QuickChatProviderId,
      key: Schema.NullOr(Schema.NonEmptyString),
    },
    error: QuickChatError,
  }),
  /** Every quick chat, most recently updated first, re-sent whenever any change. */
  Rpc.make("quickChats", {
    success: Schema.Array(QuickChatSummary),
    stream: true,
  }),
  /** One quick chat with its messages, re-sent as it changes (an answer arriving, say). */
  Rpc.make("quickChat", {
    payload: { id: QuickChatId },
    success: QuickChat,
    error: QuickChatError,
    stream: true,
  }),
  /**
   * Asks `model` a question in a quick chat, or in a new one when `id` is
   * null, and gives the chat's id. The answer arrives in the background, in
   * `quickChat`. A chat answers one question at a time.
   */
  Rpc.make("sendQuickChat", {
    payload: {
      id: Schema.NullOr(QuickChatId),
      model: QuickChatModelChoice,
      text: Schema.NonEmptyString,
    },
    success: QuickChatId,
    error: QuickChatError,
  }),
  /** Stops the answer arriving in a quick chat, keeping what has arrived. */
  Rpc.make("stopQuickChat", {
    payload: { id: QuickChatId },
  }),
  /** Deletes a quick chat for good. */
  Rpc.make("deleteQuickChat", {
    payload: { id: QuickChatId },
  }),
);
