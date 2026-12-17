import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { LocalSettings, localSettingsLayer, type AppSettingsStore } from "./makeAppSettings.ts";
import { makeDrafts, type DraftsStore } from "./makeDrafts.ts";
import { makePinnedTags, type PinnedTagsStore } from "./makePinnedTags.ts";
import {
  makeSyncedSettings,
  type SyncedSettingsStore,
} from "./makeSyncedSettings.ts";
import {
  makeSessionImports,
  type SessionImportsStore,
} from "./makeSessionImports.ts";
import {
  makeSessionLabels,
  type SessionLabelsStore,
} from "./makeSessionLabels.ts";
import { makeRepos, type ReposStore } from "./repos/makeRepos.ts";
import {
  makeResolvedRepos,
  type ResolvedReposStore,
} from "./repos/makeResolvedRepos.ts";

export interface AppStoresShape {
  readonly labels: SessionLabelsStore;
  readonly imports: SessionImportsStore;
  readonly drafts: DraftsStore;
  readonly repos: ReposStore;
  /** The repos with their `.simplkode/config.yaml` merged in, kept live. */
  readonly resolvedRepos: ResolvedReposStore;
  readonly settings: AppSettingsStore;
  readonly pinnedTags: PinnedTagsStore;
  /** The settings synced across the fleet, over `settings` and `pinnedTags`. */
  readonly synced: SyncedSettingsStore;
}

/**
 * The app layer's live SQLite-backed stores, shared between `/app` and
 * simplkode's MCP tools so drafts created by agents appear live in clients.
 */
export class AppStores extends Context.Service<AppStores, AppStoresShape>()(
  "simplkode/app/AppStores",
) {}

export const layer = Layer.effect(
  AppStores,
  Effect.gen(function* () {
    const labels = yield* makeSessionLabels;
    const imports = yield* makeSessionImports;
    const drafts = yield* makeDrafts;
    const repos = yield* makeRepos;
    const resolvedRepos = yield* makeResolvedRepos(repos);
    const settings = yield* LocalSettings;
    const pinnedTags = yield* makePinnedTags;
    const synced = yield* makeSyncedSettings({ pinnedTags, settings });

    return AppStores.of({
      labels,
      imports,
      drafts,
      repos,
      resolvedRepos,
      settings,
      pinnedTags,
      synced,
    });
  }),
).pipe(Layer.provide(localSettingsLayer));
