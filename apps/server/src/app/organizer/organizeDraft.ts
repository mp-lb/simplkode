import {
  limitNotes,
  OrganizerError,
  type DraftOrganization,
  type Repo,
  type RepoId,
} from "@mp-lb/simplkode-app";
import type { ModelChoice } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { PinnedTagsStore } from "../makePinnedTags.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import { buildOrganizerPrompt } from "./buildOrganizerPrompt.ts";
import { OrganizerAnswer } from "./OrganizerAnswer.ts";
import { organizerAnswerJsonSchema } from "./organizerAnswerJsonSchema.ts";
import type { OrganizerSessions } from "./OrganizerSessions.ts";
import { isQuickChatModel } from "../quickChats/isQuickChatModel.ts";
import { pickModel } from "./pickModel.ts";
import { pickRepoIds } from "./pickRepoIds.ts";
import { recentChats } from "./recentChats.ts";
import { tidyLabel } from "./tidyLabel.ts";
import { tidyTags } from "./tidyTags.ts";
import { uniqueLabel } from "./uniqueLabel.ts";

const decodeAnswer = Schema.decodeUnknownEffect(OrganizerAnswer);

/**
 * The longest prompt the organizer sends, in characters (roughly 30,000
 * tokens). Beyond it the organizer gives up rather than cutting context,
 * and the user fills the chat in themselves.
 */
const PROMPT_MAX_LENGTH = 120_000;

/**
 * The organizer's picks for a new chat from its message so far: label,
 * tags, repos, whether to work in worktrees, the model and notes. Fields
 * the user has set (non-null in `chosen`) are context for the model, and
 * come back null whatever it says. Its picks from last time (`previous`,
 * for the fields it still picks) are shown to the model too, so a small
 * change to the message tweaks them rather than starting over. The label is tidied and made unlike
 * the recent chats'; tags follow the spelling of tags in use; repos and
 * the model are only picked from what's actually available. Fails if the
 * prompt would be too long for the model, or the model can't be asked or
 * its answer can't be read.
 */
export const organizeDraft = (
  deps: {
    readonly sessions: Pick<OrganizerSessions, "list" | "providers">;
    /** The preparation model, asked one JSON question. */
    readonly ask: (
      prompt: string,
      schema: Record<string, unknown>,
    ) => Effect.Effect<unknown, Error>;
    readonly labels: Pick<SessionLabelsStore, "current">;
    /** The repos with their settings in effect, files freshly read. */
    readonly repos: { readonly get: Effect.Effect<ReadonlyArray<Repo>> };
    readonly settings: Pick<AppSettingsStore, "get">;
    readonly pinnedTags: Pick<PinnedTagsStore, "get">;
  },
  input: {
    readonly text: string;
    readonly label: string | null;
    readonly tags: ReadonlyArray<string> | null;
    readonly repoIds: ReadonlyArray<RepoId> | null;
    readonly worktrees: boolean | null;
    readonly model: ModelChoice | null;
    readonly notes: string | null;
    /** What it picked last time, for the fields it still picks. */
    readonly previous: DraftOrganization;
  },
) =>
  Effect.gen(function* () {
    const labels = yield* deps.labels.current;
    const repos = yield* deps.repos.get;
    const sessions = yield* deps.sessions.list;
    const providers = (yield* deps.sessions.providers).filter(
      (provider) => provider.status === "ready",
    );
    const { organizerInstructions } = yield* deps.settings.get;
    // Pinned tags count as in use even while no session has them.
    const tagsInUse = [
      ...new Set([
        ...(yield* deps.pinnedTags.get),
        ...labels.flatMap((label) => label.tags),
      ]),
    ];
    const recent = recentChats({ sessions, labels, repos });
    const slug = new Map(repos.map((repo) => [repo.id, repo.slug]));
    const slugs = (ids: ReadonlyArray<RepoId> | null) =>
      ids && ids.flatMap((id) => slug.get(id) ?? []);
    // Only the fields it still picks: the user's own are under `chosen`.
    const { previous } = input;
    const unlessChosen = <A>(chosen: unknown, value: A | null) =>
      chosen === null ? value : null;

    const prompt = buildOrganizerPrompt({
      instructions: organizerInstructions,
      message: input.text,
      repos: repos.map((repo) => ({
        slug: repo.slug,
        description: repo.description,
        tags: repo.tags,
      })),
      tagsInUse,
      recent,
      providers: providers
        .filter((provider) => provider.kind === "agent")
        .map((provider) => ({
          id: provider.id,
          name: provider.name,
          models: provider.models.map((model) => ({
            id: model.id,
            name: model.name,
          })),
        })),
      chosen: {
        label: input.label,
        tags: input.tags,
        repos: slugs(input.repoIds),
        worktrees: input.worktrees,
        model: input.model,
        notes: input.notes,
      },
      previous: {
        label: unlessChosen(input.label, previous.label),
        tags: unlessChosen(input.tags, previous.tags),
        repos: unlessChosen(input.repoIds, slugs(previous.repoIds)),
        worktrees: unlessChosen(input.worktrees, previous.worktrees),
        model: unlessChosen(input.model, previous.model),
        notes: unlessChosen(input.notes, previous.notes),
      },
    });
    if (prompt.length > PROMPT_MAX_LENGTH)
      return yield* new OrganizerError({
        reason: "too_large",
        message:
          "The organizer's context window overflowed: there's too much to tell it.",
      });

    const answer = yield* deps
      .ask(prompt, organizerAnswerJsonSchema)
      .pipe(
        Effect.flatMap(decodeAnswer),
        Effect.mapError(
          (cause) =>
            new OrganizerError({
              reason: "unavailable",
              message:
                cause instanceof Error
                  ? cause.message
                  : "The organizer got no answer.",
            }),
        ),
      );

    const label = tidyLabel(answer.label);
    const model =
      input.model !== null ? null : pickModel(answer.model, providers);
    // Quick chats can't work on repos, so a chat with a quick chat model gets none.
    const quickChat = isQuickChatModel(input.model ?? model, providers);
    return {
      label:
        input.label !== null || label === ""
          ? null
          : uniqueLabel(
              label,
              recent.map((chat) => chat.label),
            ),
      tags: input.tags !== null ? null : tidyTags(answer.tags, tagsInUse),
      repoIds:
        input.repoIds !== null
          ? null
          : quickChat
            ? []
            : pickRepoIds(answer.repos, repos),
      worktrees:
        input.worktrees !== null ? null : quickChat ? false : answer.worktrees,
      model,
      notes: input.notes !== null ? null : limitNotes(answer.notes.trim()),
    } satisfies DraftOrganization;
  });
