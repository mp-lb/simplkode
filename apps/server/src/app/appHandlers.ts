import {
  AppRpcs,
  archivedChatsToDelete,
  RepoError,
} from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";
import { findT3Chats } from "../importers/t3/findT3Chats.ts";
import { searchFiles } from "./files/searchFiles.ts";
import type { WorktreeCleanup } from "./cleanup/makeWorktreeCleanup.ts";
import type { JobRunner } from "./jobs/makeJobRunner.ts";
import type { JobsStore } from "./jobs/makeJobs.ts";
import { watchMachineStats } from "./stats/watchMachineStats.ts";
import type { ServerConfig } from "../config.ts";
import type { DraftsStore } from "./makeDrafts.ts";
import type { AppSettingsStore } from "./makeAppSettings.ts";
import { integrationHandlers } from "./integrations/integrationHandlers.ts";
import { gitHandlers } from "./git/gitHandlers.ts";
import { exportRepos } from "./repos/exportRepos.ts";
import { findRepos } from "./repos/findRepos.ts";
import { flushRepoConfig } from "./repos/flushRepoConfig.ts";
import { importRepos } from "./repos/importRepos.ts";
import { inspectRepoPath } from "./repos/inspectRepoPath.ts";
import type { PinnedTagsStore } from "./makePinnedTags.ts";
import type { ReposStore } from "./repos/makeRepos.ts";
import { readRepoConfig } from "./repos/readRepoConfig.ts";
import { worktreeHandlers } from "./worktrees/worktreeHandlers.ts";
import { zapperHandlers } from "./zapper/zapperHandlers.ts";
import { organizeDraft } from "./organizer/organizeDraft.ts";
import type { OrganizerSessions } from "./organizer/OrganizerSessions.ts";
import { prepareSessionRepos } from "./sessionRepos/prepareSessionRepos.ts";
import { isQuickChatModel } from "./quickChats/isQuickChatModel.ts";
import { withoutQuickChatRepos } from "./quickChats/withoutQuickChatRepos.ts";
import type { SessionImportsStore } from "./makeSessionImports.ts";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly imports: SessionImportsStore;
  readonly drafts: DraftsStore;
  readonly repos: ReposStore;
  readonly settings: AppSettingsStore;
  readonly pinnedTags: PinnedTagsStore;
  /** Removes archived sessions' worktrees. */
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
    snooze: ({ id, until }) => deps.labels.snooze(id, until),
    // Archiving starts removing the session's worktrees; unarchiving stops it.
    archive: ({ id, archived }) =>
      Effect.andThen(
        deps.labels.archive(id, archived),
        archived ? deps.cleanup.start(id, false) : deps.cleanup.stop(id),
      ),
    jobs: () => deps.jobs.changes,
    machineStats: () =>
      watchMachineStats({ config: deps.config, settings: deps.settings }),
    retryJob: ({ id, force }) => deps.runner.retry(id, force),
    dismissJob: ({ id }) => deps.runner.remove(id),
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
    prepareSessionRepos: ({ repoIds, worktrees }) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const repos = yield* deps.repos.get;
          const { worktreesFolder, integrations } = yield* deps.settings.get;
          return prepareSessionRepos({
            repos,
            repoIds,
            // Worktrees are Git's: with the integration off, a hidden choice
            // (say, the organizer's) never makes one.
            worktrees: worktrees && integrations.git,
            worktreesFolder,
          });
        }),
      ).pipe(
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
    setPinnedTags: ({ tags }) => deps.pinnedTags.set(tags),
    setNotes: ({ id, notes }) => deps.labels.setNotes(id, notes),
    organizeDraft: (input) =>
      organizeDraft(
        {
          sessions: deps.organizer,
          labels: deps.labels,
          repos: deps.repos,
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
    markDraftLaunched: ({ id }) => deps.drafts.markLaunched(id),
    deleteDraft: ({ id }) => deps.drafts.remove(id),
    settings: () => deps.settings.changes,
    saveSettings: ({ settings }) => deps.settings.save(settings),
    ...worktreeHandlers(deps),
    ...integrationHandlers(deps.integrations),
    ...zapperHandlers(deps),
    ...gitHandlers(deps),
    repos: () => deps.repos.changes,
    createRepo: ({ content }) => deps.repos.create(content),
    updateRepo: ({ id, content }) => deps.repos.update(id, content),
    pinRepo: ({ id, pinned }) => deps.repos.setPinned(id, pinned),
    exportRepos: () => Effect.map(deps.repos.get, exportRepos),
    importRepos: (input) => importRepos(deps.repos, input),
    inspectRepoPath: ({ localPath }) =>
      Effect.flatMap(deps.repos.get, (repos) =>
        inspectRepoPath(localPath, repos),
      ),
    repoConfig: ({ id }) =>
      Effect.gen(function* () {
        const repo = (yield* deps.repos.get).find((r) => r.id === id);
        if (!repo)
          return yield* new RepoError({
            reason: "not_found",
            message: "That repo no longer exists.",
          });
        return yield* readRepoConfig(repo.localPath);
      }),
    flushRepoConfig: ({ id }) =>
      Effect.gen(function* () {
        const repo = (yield* deps.repos.get).find((r) => r.id === id);
        if (!repo)
          return yield* new RepoError({
            reason: "not_found",
            message: "That repo no longer exists.",
          });
        yield* flushRepoConfig(repo);
      }),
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
          (old) => deps.labels.archive(old, true),
          {
            discard: true,
          },
        );
      }),
    // T3's database is another app's: if it can't be read, there's nothing to import.
    t3Chats: () =>
      Effect.gen(function* () {
        const imported = yield* deps.imports.sources;
        const chats = yield* Effect.try(findT3Chats).pipe(
          Effect.tapError((cause) =>
            Effect.logWarning("Could not read T3 Code's chats", { cause }),
          ),
          Effect.orElseSucceed(() => []),
        );
        return chats.map((chat) => ({
          ...chat,
          imported: imported.has(chat.source),
        }));
      }),
    searchFiles: (input) => searchFiles(input),
  });
