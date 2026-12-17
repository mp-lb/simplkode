import { type MachineStats, AppRpcs, archivedChatsToDelete } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";
import { findImportableChats } from "../importers/findImportableChats.ts";
import { searchFiles } from "./files/searchFiles.ts";
import type { WorktreeCleanup } from "./cleanup/makeWorktreeCleanup.ts";
import type { JobRunner } from "./jobs/makeJobRunner.ts";
import type { JobsStore } from "./jobs/makeJobs.ts";
import { watchMachineStats } from "./stats/watchMachineStats.ts";
import type { ServerConfig } from "../config.ts";
import { deleteDraft } from "./drafts/deleteDraft.ts";
import type { DraftsStore } from "./makeDrafts.ts";
import type { AppSettingsStore } from "./makeAppSettings.ts";
import { integrationHandlers } from "./integrations/integrationHandlers.ts";
import { gitHandlers } from "./git/gitHandlers.ts";
import { cloneRepo } from "./repos/cloneRepo.ts";
import { exportRepos } from "./repos/exportRepos.ts";
import { findRepos } from "./repos/findRepos.ts";
import { flushRepoOverrides } from "./repos/flushRepoOverrides.ts";
import { importRepos } from "./repos/importRepos.ts";
import { inspectRepoPath } from "./repos/inspectRepoPath.ts";
import { missingRepos } from "./repos/missingRepos.ts";
import type { PinnedTagsStore } from "./makePinnedTags.ts";
import type { syncSettings } from "./syncSettings.ts";
import type { Fleet } from "../fleet/Fleet.ts";
import type { ReposStore } from "./repos/makeRepos.ts";
import type { ResolvedReposStore } from "./repos/makeResolvedRepos.ts";
import { worktreeHandlers } from "./worktrees/worktreeHandlers.ts";
import { zapperHandlers } from "./zapper/zapperHandlers.ts";
import { askPreparationModel } from "./organizer/askPreparationModel.ts";
import { organizeDraft } from "./organizer/organizeDraft.ts";
import type { OrganizerSessions } from "./organizer/OrganizerSessions.ts";
import { prepareDraftRepos } from "./sessionRepos/prepareDraftRepos.ts";
import { isQuickChatModel } from "./quickChats/isQuickChatModel.ts";
import { withoutQuickChatRepos } from "./quickChats/withoutQuickChatRepos.ts";
import type { SessionImportsStore } from "./makeSessionImports.ts";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";
import type { Locks } from "./locks/makeLocks.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly imports: SessionImportsStore;
  readonly drafts: DraftsStore;
  readonly repos: ReposStore;
  readonly resolvedRepos: ResolvedReposStore;
  readonly settings: AppSettingsStore;
  readonly agentMemory: Effect.Effect<NonNullable<MachineStats["agentMemory"]>>;
  readonly pinnedTags: PinnedTagsStore;
  /** The locks agents take, with their holders and queues. */
  readonly locks: Locks;
  readonly syncNow: Effect.Success<ReturnType<typeof syncSettings>>;
  readonly fleet: Fleet["Service"];
  /** Stops a session's agent if it's busy, before it's archived. */
  readonly stopBusySession: (id: SessionId) => Effect.Effect<void>;
  /** Removes archived sessions' and deleted drafts' worktrees. */
  readonly cleanup: WorktreeCleanup;
  /** The background jobs under way or stuck, and what runs them. */
  readonly jobs: JobsStore;
  readonly runner: JobRunner;
  /** Where chats are kept, for measuring the space they take. */
  readonly config: Pick<ServerConfig["Service"], "dataDir" | "chatsDir">;
  /** The sessions calls the organizer asks its model through. */
  readonly organizer: OrganizerSessions;
  /** Runs the user's commands, such as repos' setup commands. */
  readonly spawner: ChildProcessSpawner.ChildProcessSpawner["Service"];
  /** The integration center's engine operations, prompts and services. */
  readonly integrations: Parameters<typeof integrationHandlers>[0];
}) =>
  AppRpcs.of({
    labels: () => deps.labels.changes,
    snooze: ({ id, until, note }) => deps.labels.snooze(id, until, note),
    setSnoozeNote: ({ id, note }) => deps.labels.setSnoozeNote(id, note),
    // Archiving stops a busy agent, then starts removing the session's
    // worktrees; unarchiving stops removing them.
    archive: ({ id, archived }) =>
      Effect.gen(function* () {
        if (archived) yield* deps.stopBusySession(id);
        yield* deps.labels.archive(id, archived);
        // An archived chat won't release its locks, so the next in line gets them now.
        if (archived) yield* deps.locks.releaseAll(id);
        yield* archived ? deps.cleanup.start(id, false) : deps.cleanup.stop(id);
      }),
    jobs: () => deps.jobs.changes,
    machineStats: () => watchMachineStats(deps),
    retryJob: ({ id, force }) => deps.runner.retry(id, force),
    dismissJob: ({ id }) => deps.runner.remove(id),
    clearFinishedJobs: () => deps.jobs.forgetAllDone,
    deleteArchivedChats: () =>
      Effect.gen(function* () {
        const sessionIds = archivedChatsToDelete(
          yield* deps.labels.current,
          yield* deps.jobs.current,
        );
        if (sessionIds.length > 0)
          yield* deps.runner.start({
            type: "delete_archived_chats",
            sessionIds,
          });
      }),
    pin: ({ id, pinned }) => deps.labels.pin(id, pinned),
    movePin: ({ id, position }) => deps.labels.movePin(id, position),
    markRead: ({ id, read }) => deps.labels.markRead(id, read),
    setTags: ({ id, tags }) => deps.labels.setTags(id, tags),
    // A quick chat works on no repos.
    setRepos: ({ id, repos }) =>
      Effect.gen(function* () {
        const session = (yield* deps.organizer.list).find(
          (session) => session.id === id,
        );
        const providers = yield* deps.organizer.providers;
        const quickChat =
          session !== undefined && isQuickChatModel(session.model, providers);
        yield* deps.labels.setRepos(id, quickChat ? [] : repos);
      }),
    prepareSessionRepos: (input) =>
      prepareDraftRepos(deps, input).pipe(
        Stream.provideService(
          ChildProcessSpawner.ChildProcessSpawner,
          deps.spawner,
        ),
      ),
    renameTag: ({ from, to }) =>
      Effect.andThen(
        deps.labels.renameTag(from, to),
        deps.pinnedTags.rename(from, to),
      ),
    deleteTag: ({ tag }) =>
      Effect.andThen(deps.labels.deleteTag(tag), deps.pinnedTags.remove(tag)),
    pinnedTags: () => deps.pinnedTags.changes,
    locks: () => deps.locks.changes,
    releaseLock: ({ name, sessionId }) =>
      Effect.asVoid(deps.locks.release(name, sessionId)),
    reorderLockQueue: ({ name, sessionIds }) =>
      deps.locks.reorder(name, sessionIds),
    deleteLock: ({ name }) => Effect.asVoid(deps.locks.remove(name)),
    fleet: () => deps.fleet.changes,
    signIn: ({ openBrowser }) => deps.fleet.signIn(openBrowser ?? true),
    finishSignIn: ({ address }) => deps.fleet.finishSignIn(address),
    signOut: () => deps.fleet.signOut,
    retryComputer: ({ id }) => deps.fleet.retry(id),
    removeDevice: ({ id }) => deps.fleet.removeDevice(id),
    acknowledgeNewDevices: () => deps.fleet.acknowledgeNewDevices,
    forgetDevices: ({ devices }) => deps.fleet.forgetDevices(devices),
    setPinnedTags: ({ tags }) => deps.pinnedTags.set(tags),
    syncSettingsNow: () => deps.syncNow,
    stopSettingsSync: () => deps.fleet.stopSettingsSync,
    setNotes: ({ id, notes }) => deps.labels.setNotes(id, notes),
    organizeDraft: (input) =>
      organizeDraft(
        {
          sessions: deps.organizer,
          ask: askPreparationModel,
          labels: deps.labels,
          repos: { get: deps.resolvedRepos.refresh() },
          settings: deps.settings,
          pinnedTags: deps.pinnedTags,
        },
        input,
      ),
    drafts: () => deps.drafts.changes,
    saveDraft: ({ id, content }) =>
      Effect.flatMap(deps.organizer.providers, (providers) =>
        deps.drafts.save(id, withoutQuickChatRepos(content, providers)),
      ),
    markDraftLaunched: ({ id, sessionId }) =>
      Effect.gen(function* () {
        const draft = yield* deps.drafts.find(id);
        if (sessionId && draft?.createdBy)
          yield* deps.labels.setDraftCreator(sessionId, draft.createdBy);
        yield* deps.drafts.markLaunched(id);
      }),
    deleteDraft: ({ id }) => deleteDraft(deps, id),
    settings: () => deps.settings.changes,
    saveSettings: ({ settings }) => deps.settings.save(settings),
    ...worktreeHandlers(deps),
    ...integrationHandlers(deps.integrations),
    ...zapperHandlers(deps),
    ...gitHandlers(deps),
    repos: () => deps.resolvedRepos.changes,
    refreshRepos: () => Effect.asVoid(deps.resolvedRepos.refresh()),
    createRepo: ({ content }) => deps.repos.create(content),
    updateRepo: ({ id, content }) => deps.repos.update(id, content),
    pinRepo: ({ id, pinned }) => deps.repos.setPinned(id, pinned),
    exportRepos: () => Effect.map(deps.resolvedRepos.refresh(), exportRepos),
    importRepos: (input) => importRepos(deps.repos, input),
    missingRepos: () => Effect.map(deps.repos.get, missingRepos),
    cloneRepo: ({ id }) => cloneRepo(deps.repos, id),
    inspectRepoPath: ({ localPath }) =>
      Effect.flatMap(deps.repos.get, (repos) =>
        inspectRepoPath(localPath, repos),
      ),
    flushRepoConfig: ({ id }) => flushRepoOverrides(deps.repos, id),
    deleteRepo: ({ id }) =>
      Effect.andThen(deps.repos.remove(id), deps.labels.forgetRepo(id)),
    findRepos: () =>
      Effect.gen(function* () {
        const { reposFolder } = yield* deps.settings.get;
        const repos = yield* deps.repos.get;
        return yield* findRepos(reposFolder, repos);
      }),
    recordImport: ({ id, source }) =>
      Effect.gen(function* () {
        const earlier = yield* deps.imports.record(id, source);
        // Its history is old news: an imported chat starts read.
        yield* deps.labels.markRead(id, true);
        yield* Effect.forEach(
          earlier,
          (old) =>
            Effect.andThen(
              deps.labels.archive(old, true),
              deps.locks.releaseAll(old),
            ),
          {
            discard: true,
          },
        );
      }),
    importableChats: ({ from }) =>
      Effect.gen(function* () {
        const imported = yield* deps.imports.sources;
        const chats = yield* findImportableChats({
          from,
          chatsDir: deps.config.chatsDir,
        });
        return chats.map((chat) => ({
          ...chat,
          imported: imported.has(chat.source),
        }));
      }),
    searchFiles: (input) => searchFiles(input),
  });
