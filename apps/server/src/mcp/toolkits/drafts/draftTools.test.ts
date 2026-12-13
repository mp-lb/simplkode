import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, describe, it } from "@effect/vitest";
import {
  EnvironmentId,
  OrchestratorMcpFailure,
  ProviderInstanceId,
  ThreadId,
  type ServerProvider,
} from "@mp-lb/simplkode-contracts";
import { RepoId } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { McpServer, type Tool } from "effect/ai";
import * as AppStores from "../../../app/AppStores.ts";
import * as ServerConfig from "../../../config.ts";
import { runMigrations } from "../../../persistence/Migrations.ts";
import * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import type { DeleteDraftResult } from "./DeleteDraftResult.ts";
import type { DraftResult } from "./DraftResult.ts";
import { DraftToolkit } from "./DraftToolkit.ts";
import { draftHandlers } from "./draftHandlers.ts";

const claudeInstanceId = ProviderInstanceId.make("claudeAgent");
const antigravityInstanceId = ProviderInstanceId.make("antigravity");
const opencodeInstanceId = ProviderInstanceId.make("opencode");

const defaultScope: McpInvocationContext.McpInvocationScope = {
  environmentId: EnvironmentId.make("env-test"),
  capabilities: new Set(["orchestration"]),
  issuedAt: 0,
  requestNamespace: "session-1",
  thread: {
    threadId: ThreadId.make("thread-1"),
    providerSessionId: "session-1",
    providerInstanceId: claudeInstanceId,
  },
};

const makeProvider = (input: {
  readonly driver: "claudeAgent" | "antigravity" | "opencode";
  readonly instanceId: ProviderInstanceId;
  readonly ready?: boolean;
  readonly message?: string;
  readonly models: ReadonlyArray<{
    readonly slug: string;
    readonly name: string;
    readonly isDefault?: boolean;
    readonly aliases?: ReadonlyArray<string>;
  }>;
}): ServerProvider =>
  ({
    driver: input.driver,
    instanceId: input.instanceId,
    displayName: input.driver,
    enabled: input.ready ?? true,
    installed: input.ready ?? true,
    status: (input.ready ?? true) ? "ready" : "error",
    message: input.message,
    auth: {
      status: (input.ready ?? true) ? "authenticated" : "unauthenticated",
    },
    models: input.models,
    supportedRuntimeModes: [
      "approval-required",
      "auto-accept-edits",
      "full-access",
    ],
  }) as unknown as ServerProvider;

const testProviders: ReadonlyArray<ServerProvider> = [
  makeProvider({
    driver: "claudeAgent",
    instanceId: claudeInstanceId,
    models: [
      {
        slug: "claude-sonnet-4-6",
        name: "Claude Sonnet 4.6",
        isDefault: true,
        aliases: ["sonnet"],
      },
      {
        slug: "claude-opus-4-6",
        name: "Claude Opus 4.6",
        aliases: ["opus"],
      },
    ],
  }),
  makeProvider({
    driver: "antigravity",
    instanceId: antigravityInstanceId,
    models: [
      {
        slug: "gemini-3.8-flash",
        name: "Gemini 3.8 Flash",
        isDefault: true,
      },
    ],
  }),
  makeProvider({
    driver: "opencode",
    instanceId: opencodeInstanceId,
    ready: false,
    message: "OpenCode is not signed in.",
    models: [{ slug: "gpt-5", name: "GPT-5", isDefault: true }],
  }),
];

type ToolName = keyof typeof DraftToolkit.tools;

type ToolOutcome<A> =
  | { readonly isFailure: false; readonly result: A }
  | { readonly isFailure: true; readonly result: OrchestratorMcpFailure };

const isMcpFailure = Schema.is(OrchestratorMcpFailure);

const toToolOutcome = <A>(
  raw: Tool.HandlerResult<(typeof DraftToolkit.tools)[ToolName]>,
): ToolOutcome<A> =>
  raw.isFailure
    ? {
        isFailure: true,
        result: isMcpFailure(raw.result)
          ? raw.result
          : new OrchestratorMcpFailure({
              code: "invalid_request",
              message: String(raw.result),
            }),
      }
    : { isFailure: false, result: raw.result as A };

const mockServerConfig = Layer.mock(ServerConfig.ServerConfig)({
  dataDir: "/tmp/simplkode-test",
} as ServerConfig.ServerConfig["Service"]);

const withDraftHarness = <A, E>(
  body: (ctx: {
    readonly stores: AppStores.AppStoresShape;
    readonly call: (
      input: Schema.Json,
      scope?: McpInvocationContext.McpInvocationScope,
    ) => Effect.Effect<ToolOutcome<DraftResult>, unknown>;
    readonly update: (
      input: Schema.Json,
      scope?: McpInvocationContext.McpInvocationScope,
    ) => Effect.Effect<ToolOutcome<DraftResult>, unknown>;
    readonly remove: (
      input: Schema.Json,
      scope?: McpInvocationContext.McpInvocationScope,
    ) => Effect.Effect<ToolOutcome<DeleteDraftResult>, unknown>;
  }) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const storesLayer = AppStores.layer.pipe(Layer.provide(mockServerConfig));
    const providersLayer = Layer.mock(ProviderRegistry.ProviderRegistry)({
      getProviders: Effect.succeed(testProviders),
    });
    const fullLayer = draftHandlers.pipe(
      Layer.provideMerge(storesLayer),
      Layer.provideMerge(providersLayer),
      Layer.provideMerge(NodeCrypto.layer),
    );

    return yield* Effect.gen(function* () {
      const stores = yield* AppStores.AppStores;
      const toolkit = yield* DraftToolkit;
      const handle =
        <A>(name: ToolName) =>
        (
          input: Schema.Json,
          scope: McpInvocationContext.McpInvocationScope = defaultScope,
        ) =>
          toolkit.handle(name, input as never).pipe(
            Effect.flatMap(Stream.runLast),
            Effect.map(
              Option.getOrThrowWith(
                () => new Error(`${name} handler emitted no result`),
              ),
            ),
            Effect.map((raw) => toToolOutcome<A>(raw)),
            Effect.provideService(
              McpInvocationContext.McpInvocationContext,
              scope,
            ),
          );
      return yield* body({
        stores,
        call: handle<DraftResult>("create_draft"),
        update: handle<DraftResult>("update_draft"),
        remove: handle<DeleteDraftResult>("delete_draft"),
      });
    }).pipe(Effect.provide(fullLayer));
  }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })));

const latestDrafts = (stores: AppStores.AppStoresShape) =>
  stores.drafts.changes.pipe(
    Stream.runHead,
    Effect.map(Option.getOrElse(() => [])),
  );

describe("draft MCP tools", () => {
  it.effect(
    "creates a minimal draft with empty userSet so preparation fills the rest",
    () =>
      withDraftHarness(({ stores, call }) =>
        Effect.gen(function* () {
          const outcome = yield* call({
            prompt: "Investigate flaky CI runs in the desktop workflow.",
          });

          assert.isFalse(outcome.isFailure);
          if (outcome.isFailure) return;
          assert.isTrue(outcome.result.draftId.startsWith("draft:"));
          assert.strictEqual(
            outcome.result.ref,
            outcome.result.draftId.slice("draft:".length, "draft:".length + 8),
          );
          assert.strictEqual(
            outcome.result.label,
            "Investigate flaky CI runs in the desktop workflow.",
          );
          assert.deepEqual(outcome.result.repos, []);
          assert.isFalse(outcome.result.worktrees);
          assert.deepEqual(outcome.result.tags, []);
          assert.isNull(outcome.result.model);
          assert.isNull(outcome.result.access);
          assert.isFalse(outcome.result.pinned);

          const drafts = yield* latestDrafts(stores);
          assert.lengthOf(drafts, 1);
          const saved = drafts[0]!;
          assert.strictEqual(saved.id, outcome.result.draftId);
          assert.isNull(saved.sessionId);
          assert.strictEqual(saved.createdBy, "thread-1");
          assert.isNotNull(saved.agentSavedAt);
          assert.strictEqual(
            saved.text,
            "Investigate flaky CI runs in the desktop workflow.",
          );
          assert.deepEqual(saved.userSet, []);
        }),
      ),
  );

  it.effect(
    "resolves repos, tags, model, access, notes, pin and marks supplied fields in userSet",
    () =>
      withDraftHarness(({ stores, call }) =>
        Effect.gen(function* () {
          const repo = yield* stores.repos.create({
            slug: "simplkode",
            localPath: "/tmp/simplkode",
            remote: "mp-lb/simplkode",
            type: "github",
            tags: [],
            emoji: "",
            description: "",
            setupCommand: "",
          });
          yield* stores.pinnedTags.set(["BugFix"]);
          yield* stores.labels.setTags("s1" as SessionId, ["FollowUp"]);

          const outcome = yield* call({
            prompt: "Add unit tests for the new draft tool.",
            title: "Test draft tool",
            repos: ["SIMPLKODE", "simplkode"],
            worktrees: true,
            tags: ["#bugfix", "followup", "new-tag", "NEW-TAG"],
            notes: "  Mentioned in code review  ",
            pinned: true,
            provider: "claudeAgent",
            model: "opus",
            access: "edits",
          });

          assert.isFalse(outcome.isFailure);
          if (outcome.isFailure) return;
          assert.strictEqual(outcome.result.label, "Test draft tool");
          assert.deepEqual(outcome.result.repos, ["simplkode"]);
          assert.isTrue(outcome.result.worktrees);
          assert.deepEqual(outcome.result.tags, [
            "BugFix",
            "FollowUp",
            "new-tag",
          ]);
          assert.deepEqual(outcome.result.model, {
            provider: "claude",
            model: "claude-opus-4-6",
          });
          assert.strictEqual(outcome.result.access, "edits");
          assert.isTrue(outcome.result.pinned);

          const drafts = yield* latestDrafts(stores);
          assert.lengthOf(drafts, 1);
          const saved = drafts[0]!;
          assert.deepEqual(saved.repoIds, [repo.id]);
          assert.strictEqual(saved.notes, "Mentioned in code review");
          assert.deepEqual(saved.userSet, [
            "label",
            "repos",
            "worktrees",
            "tags",
            "model",
            "notes",
          ]);
        }),
      ),
  );

  it.effect(
    "resolves model-only across ready providers and provider-only to default model",
    () =>
      withDraftHarness(({ call }) =>
        Effect.gen(function* () {
          const crossProvider = yield* call({
            prompt: "Draft a Gemini task.",
            model: "gemini-3.8-flash",
          });
          assert.isFalse(crossProvider.isFailure);
          if (crossProvider.isFailure) return;
          assert.deepEqual(crossProvider.result.model, {
            provider: "antigravity",
            model: "gemini-3.8-flash",
          });

          const providerOnly = yield* call({
            prompt: "Draft a Claude task.",
            provider: "claude",
          });
          assert.isFalse(providerOnly.isFailure);
          if (providerOnly.isFailure) return;
          assert.deepEqual(providerOnly.result.model, {
            provider: "claude",
            model: "claude-sonnet-4-6",
          });
        }),
      ),
  );

  it.effect(
    "is idempotent when clientRequestId is reused in the same session",
    () =>
      withDraftHarness(({ stores, call }) =>
        Effect.gen(function* () {
          const first = yield* call({
            prompt: "First version",
            title: "Retry draft",
            clientRequestId: "draft-req-1",
          });
          const second = yield* call({
            prompt: "Updated version",
            title: "Retry draft",
            clientRequestId: "draft-req-1",
          });

          assert.isFalse(first.isFailure);
          assert.isFalse(second.isFailure);
          if (first.isFailure || second.isFailure) return;
          assert.strictEqual(first.result.draftId, second.result.draftId);
          const drafts = yield* latestDrafts(stores);
          assert.lengthOf(drafts, 1);
          assert.strictEqual(drafts[0]?.text, "Updated version");
        }),
      ),
  );

  it.effect(
    "fails with helpful messages for unknown repos, invalid tags, and unavailable providers/models",
    () =>
      withDraftHarness(({ stores, call }) =>
        Effect.gen(function* () {
          yield* stores.repos.create({
            slug: "simplkode",
            localPath: "/tmp/simplkode",
            remote: "mp-lb/simplkode",
            type: "github",
            tags: [],
            emoji: "",
            description: "",
            setupCommand: "",
          });

          const badRepo = yield* call({
            prompt: "Work on missing repo",
            repos: ["nope"],
          });
          assert.isTrue(badRepo.isFailure);
          if (badRepo.isFailure) {
            assert.strictEqual(badRepo.result.code, "invalid_request");
            assert.include(badRepo.result.message, "nope");
            assert.include(badRepo.result.message, "simplkode");
          }

          const badTag = yield* call({
            prompt: "Work on bad tag",
            tags: ["bad tag!"],
          });
          assert.isTrue(badTag.isFailure);
          if (badTag.isFailure) {
            assert.strictEqual(badTag.result.code, "invalid_request");
            assert.include(badTag.result.message, "bad tag!");
          }

          const unreadyProvider = yield* call({
            prompt: "Use unready provider",
            provider: "opencode",
          });
          assert.isTrue(unreadyProvider.isFailure);
          if (unreadyProvider.isFailure) {
            assert.strictEqual(
              unreadyProvider.result.code,
              "provider_unavailable",
            );
            assert.include(
              unreadyProvider.result.message,
              "OpenCode is not signed in.",
            );
          }

          const badModel = yield* call({
            prompt: "Use unknown model",
            provider: "claude",
            model: "nonexistent-model",
          });
          assert.isTrue(badModel.isFailure);
          if (badModel.isFailure) {
            assert.strictEqual(badModel.result.code, "model_unavailable");
            assert.include(badModel.result.message, "claude-sonnet-4-6");
          }

          // Failed calls must not persist any drafts.
          assert.lengthOf(yield* latestDrafts(stores), 0);
        }),
      ),
  );

  it.effect(
    "rejects calls without a thread credential or orchestration capability",
    () =>
      withDraftHarness(({ call }) =>
        Effect.gen(function* () {
          const noThread = yield* call(
            { prompt: "No thread" },
            { ...defaultScope, thread: undefined },
          );
          assert.isTrue(noThread.isFailure);
          if (noThread.isFailure) {
            assert.strictEqual(
              noThread.result.code,
              "thread_credential_required",
            );
          }

          const noCapability = yield* call(
            { prompt: "No cap" },
            { ...defaultScope, capabilities: new Set() },
          );
          assert.isTrue(noCapability.isFailure);
          if (noCapability.isFailure) {
            assert.strictEqual(noCapability.result.code, "capability_denied");
          }

          // Schema rejects blank prompt (returned as tool failure when failureMode is "return").
          const blankPrompt = yield* call({ prompt: "   " });
          assert.isTrue(blankPrompt.isFailure);
        }),
      ),
  );

  it.effect(
    "updates only the given fields of the caller's own draft, by id or ref",
    () =>
      withDraftHarness(({ stores, call, update }) =>
        Effect.gen(function* () {
          const created = yield* call({
            prompt: "Fix the Forum sync bug.",
            tags: ["bugfix"],
          });
          assert.isFalse(created.isFailure);
          if (created.isFailure) return;

          const byId = yield* update({
            draftId: created.result.draftId,
            prompt: "Fix the Forum sync bug. New findings: it's the cache.",
          });
          assert.isFalse(byId.isFailure);
          if (byId.isFailure) return;
          assert.strictEqual(byId.result.draftId, created.result.draftId);
          assert.deepEqual(byId.result.tags, ["bugfix"]);

          const byRef = yield* update({
            draftId: created.result.ref.toUpperCase(),
            title: "Forum sync bug",
            pinned: true,
          });
          assert.isFalse(byRef.isFailure);
          if (byRef.isFailure) return;
          assert.strictEqual(byRef.result.label, "Forum sync bug");

          const drafts = yield* latestDrafts(stores);
          assert.lengthOf(drafts, 1);
          const saved = drafts[0]!;
          assert.strictEqual(
            saved.text,
            "Fix the Forum sync bug. New findings: it's the cache.",
          );
          assert.strictEqual(saved.title, "Forum sync bug");
          assert.isTrue(saved.pinned);
          assert.deepEqual(saved.tags, ["bugfix"]);
          assert.deepEqual(saved.userSet, ["tags", "label"]);
          assert.strictEqual(saved.createdBy, "thread-1");

          const nothing = yield* update({ draftId: created.result.ref });
          assert.isTrue(nothing.isFailure);
        }),
      ),
  );

  it.effect("deletes the caller's own draft", () =>
    withDraftHarness(({ stores, call, remove }) =>
      Effect.gen(function* () {
        const created = yield* call({ prompt: "A stale draft." });
        assert.isFalse(created.isFailure);
        if (created.isFailure) return;

        const deleted = yield* remove({ draftId: created.result.ref });
        assert.isFalse(deleted.isFailure);
        if (deleted.isFailure) return;
        assert.strictEqual(deleted.result.draftId, created.result.draftId);
        assert.strictEqual(deleted.result.label, "A stale draft.");
        assert.lengthOf(yield* latestDrafts(stores), 0);

        const again = yield* remove({ draftId: created.result.draftId });
        assert.isTrue(again.isFailure);
      }),
    ),
  );

  it.effect("never touches the user's drafts or another chat's", () =>
    withDraftHarness(({ stores, call, update, remove }) =>
      Effect.gen(function* () {
        const usersId = "draft:0123abcd-0000-4000-8000-000000000000";
        yield* stores.drafts.save(usersId, {
          sessionId: null,
          title: null,
          text: "The user's own draft",
          attachments: [],
          model: null,
          access: null,
          tags: [],
          notes: "",
          pinned: false,
          repoIds: [],
          worktrees: false,
          userSet: [],
          schedule: null,
        });
        const others = yield* call(
          { prompt: "Another chat's draft" },
          {
            ...defaultScope,
            requestNamespace: "session-2",
            thread: {
              ...defaultScope.thread!,
              threadId: ThreadId.make("thread-2"),
            },
          },
        );
        assert.isFalse(others.isFailure);
        if (others.isFailure) return;

        for (const draftId of [
          usersId,
          "0123abcd",
          others.result.draftId,
          others.result.ref,
        ]) {
          const changed = yield* update({ draftId, prompt: "Hijacked" });
          assert.isTrue(changed.isFailure);
          if (changed.isFailure)
            assert.include(changed.result.message, "created by this chat");
          assert.isTrue((yield* remove({ draftId })).isFailure);
        }

        const drafts = yield* latestDrafts(stores);
        assert.lengthOf(drafts, 2);
        assert.isTrue(drafts.every((draft) => draft.text !== "Hijacked"));
      }),
    ),
  );

  it.effect("leaves a draft holding worktrees to the user", () =>
    withDraftHarness(({ stores, call, remove }) =>
      Effect.gen(function* () {
        const created = yield* call({ prompt: "Launched once, failed." });
        assert.isFalse(created.isFailure);
        if (created.isFailure) return;
        yield* stores.drafts.holdWorktree(created.result.draftId, {
          id: RepoId.make("00000000-0000-4000-8000-000000000001"),
          worktree: "/tmp/wt-1",
        });

        const deleted = yield* remove({ draftId: created.result.draftId });
        assert.isTrue(deleted.isFailure);
        if (deleted.isFailure)
          assert.include(deleted.result.message, "worktrees");
        assert.lengthOf(yield* latestDrafts(stores), 1);
      }),
    ),
  );

  it.effect(
    "registers create_draft on McpServer with alwaysLoad metadata",
    () =>
      Effect.gen(function* () {
        yield* runMigrations();
        const storesLayer = AppStores.layer.pipe(
          Layer.provide(mockServerConfig),
        );
        const providersLayer = Layer.mock(ProviderRegistry.ProviderRegistry)({
          getProviders: Effect.succeed(testProviders),
        });
        const testAuth = McpServer.middleware<{
          provides: McpInvocationContext.McpInvocationContext;
        }>()((effect) =>
          Effect.provideService(
            effect,
            McpInvocationContext.McpInvocationContext,
            defaultScope,
          ),
        );
        const registration = Layer.effectDiscard(
          McpServer.registerToolkit(DraftToolkit),
        ).pipe(
          Layer.provide(testAuth.layer),
          Layer.provide(McpServer.McpServer.layer),
          Layer.provide(draftHandlers),
          Layer.provide(storesLayer),
          Layer.provide(providersLayer),
          Layer.provide(NodeCrypto.layer),
        );
        const server = yield* Effect.gen(function* () {
          return yield* McpServer.McpServer;
        }).pipe(
          Effect.provide(Layer.merge(McpServer.McpServer.layer, registration)),
        );

        const entry = server.tools.find(
          (candidate) => candidate.tool.name === "create_draft",
        );
        assert.isDefined(entry);
        assert.deepEqual(entry.tool._meta, {
          "anthropic/alwaysLoad": true,
        });
      }).pipe(Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" }))),
  );
});
