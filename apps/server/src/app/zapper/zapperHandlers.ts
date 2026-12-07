import {
  ZapperError,
  type RepoId,
  type ZapperAction,
} from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { ReposStore } from "../repos/makeRepos.ts";
import { findZapFolder } from "./findZapFolder.ts";
import { openZapperLink } from "./openZapperLink.ts";
import { readRepoZapOverview } from "./readRepoZapOverview.ts";
import { runZapperCommand } from "./runZapperCommand.ts";
import { sessionRepoEntries } from "../sessionRepos/sessionRepoEntries.ts";

/** The Zapper integration's calls, scoped to each session's repos. */
export const zapperHandlers = (deps: {
  readonly labels: SessionLabelsStore;
  readonly repos: ReposStore;
  readonly settings: AppSettingsStore;
}) => {
  const resolveFolder = (sessionId: SessionId, repoId: RepoId) =>
    Effect.gen(function* () {
      const { integrations } = yield* deps.settings.get;
      if (!integrations.zapper) {
        return yield* new ZapperError({
          reason: "disabled",
          message: "Zapper integration is disabled.",
        });
      }
      const [labels, repos] = yield* Effect.all([
        deps.labels.current,
        deps.repos.get,
      ]);
      const match = sessionRepoEntries(sessionId, labels, repos).find(
        (entry) => entry.repo.id === repoId,
      );
      if (!match) {
        return yield* new ZapperError({
          reason: "not_found",
          message: "That repo is not part of this chat.",
        });
      }
      const folder = yield* findZapFolder(
        match.repo.localPath,
        match.link.worktree,
      );
      if (folder === null) {
        return yield* new ZapperError({
          reason: "not_found",
          message: `${match.repo.slug} has no zap.yaml file.`,
        });
      }
      return folder;
    });

  return {
    zapperOverview: ({ sessionId }: { readonly sessionId: SessionId }) =>
      Effect.gen(function* () {
        const { integrations } = yield* deps.settings.get;
        if (!integrations.zapper) return [];
        const [labels, repos] = yield* Effect.all([
          deps.labels.current,
          deps.repos.get,
        ]);
        const entries = sessionRepoEntries(sessionId, labels, repos);
        const results = yield* Effect.forEach(
          entries,
          ({ repo, link }) =>
            Effect.gen(function* () {
              const folder = yield* findZapFolder(
                repo.localPath,
                link.worktree,
              );
              if (folder === null) return null;
              return yield* readRepoZapOverview({
                repoId: repo.id,
                slug: repo.slug,
                worktree: link.worktree !== null,
                folder,
              });
            }),
          { concurrency: 4 },
        );
        return results.filter((entry) => entry !== null);
      }),
    zapperCommand: (input: {
      readonly sessionId: SessionId;
      readonly repoId: RepoId;
      readonly action: ZapperAction;
      readonly target?: string | undefined;
      readonly params?: Readonly<Record<string, string>> | undefined;
    }) =>
      resolveFolder(input.sessionId, input.repoId).pipe(
        Effect.flatMap((folder) =>
          runZapperCommand({
            folder,
            action: input.action,
            ...(input.target !== undefined ? { target: input.target } : {}),
            ...(input.params !== undefined ? { params: input.params } : {}),
          }),
        ),
      ),
    zapperOpenLink: (input: {
      readonly sessionId: SessionId;
      readonly repoId: RepoId;
      readonly url: string;
    }) =>
      resolveFolder(input.sessionId, input.repoId).pipe(
        Effect.flatMap((folder) => openZapperLink({ folder, url: input.url })),
      ),
  };
};
