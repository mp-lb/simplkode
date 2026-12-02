import { AppRpcs } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import { findT3Chats } from "../importers/t3/findT3Chats.ts";
import type { DraftsStore } from "./makeDrafts.ts";
import type { AppSettingsStore } from "./makeAppSettings.ts";
import { findRepos } from "./repos/findRepos.ts";
import type { ReposStore } from "./repos/makeRepos.ts";
import { worktreeHandlers } from "./worktrees/worktreeHandlers.ts";
import { prepareSessionRepos } from "./sessionRepos/prepareSessionRepos.ts";
import type { SessionImportsStore } from "./makeSessionImports.ts";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly imports: SessionImportsStore;
  readonly drafts: DraftsStore;
  readonly repos: ReposStore;
  readonly settings: AppSettingsStore;
}) =>
  AppRpcs.of({
    labels: () => deps.labels.changes,
    snooze: ({ id, until }) => deps.labels.snooze(id, until),
    archive: ({ id, archived }) => deps.labels.archive(id, archived),
    pin: ({ id, pinned }) => deps.labels.pin(id, pinned),
    movePin: ({ id, position }) => deps.labels.movePin(id, position),
    markRead: ({ id, read }) => deps.labels.markRead(id, read),
    setTags: ({ id, tags }) => deps.labels.setTags(id, tags),
    setRepos: ({ id, repos }) => deps.labels.setRepos(id, repos),
    prepareSessionRepos: ({ repoIds, worktrees }) =>
      Effect.gen(function* () {
        const repos = yield* deps.repos.get;
        const { worktreesFolder } = yield* deps.settings.get;
        return yield* prepareSessionRepos({
          repos,
          repoIds,
          worktrees,
          worktreesFolder,
        });
      }),
    renameTag: ({ from, to }) => deps.labels.renameTag(from, to),
    setNotes: ({ id, notes }) => deps.labels.setNotes(id, notes),
    drafts: () => deps.drafts.changes,
    saveDraft: ({ id, content }) => deps.drafts.save(id, content),
    deleteDraft: ({ id }) => deps.drafts.remove(id),
    settings: () => deps.settings.changes,
    saveSettings: ({ settings }) => deps.settings.save(settings),
    ...worktreeHandlers(deps),
    repos: () => deps.repos.changes,
    createRepo: ({ content }) => deps.repos.create(content),
    updateRepo: ({ id, content }) => deps.repos.update(id, content),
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
  });
