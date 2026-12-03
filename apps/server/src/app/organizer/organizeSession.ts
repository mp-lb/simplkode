import type { Session, SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { PinnedTagsStore } from "../makePinnedTags.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import { buildOrganizerPrompt } from "./buildOrganizerPrompt.ts";
import { conversationText } from "./conversationText.ts";
import type { OrganizerStore } from "./makeOrganizerStore.ts";
import { OrganizerAnswer } from "./OrganizerAnswer.ts";
import { organizerAnswerJsonSchema } from "./organizerAnswerJsonSchema.ts";
import type { OrganizerSessions } from "./OrganizerSessions.ts";
import { tidyLabel } from "./tidyLabel.ts";
import { tidyTags } from "./tidyTags.ts";
import { uniqueLabel } from "./uniqueLabel.ts";

/** By this many prompts the organizer stops passing and decides. */
const PROMPTS_BEFORE_DECIDING = 3;

const decodeAnswer = Schema.decodeUnknownEffect(OrganizerAnswer);

/**
 * One look at a session: once it has a prompt the organizer hasn't read, ask
 * the model for a label and tags. It may pass while the session's purpose is
 * unclear, until the third prompt. Once it decides it's done for good: it
 * renames the session unless the user already has, and adds its tags to the
 * user's. A failed answer waits for the next prompt.
 */
export const organizeSession = (
  deps: {
    readonly sessions: OrganizerSessions;
    readonly store: Pick<OrganizerStore, "track" | "record">;
    readonly labels: Pick<SessionLabelsStore, "current" | "addTags">;
    readonly settings: Pick<AppSettingsStore, "get">;
    readonly pinnedTags: Pick<PinnedTagsStore, "get">;
  },
  id: SessionId,
  allSessions: ReadonlyArray<Session>,
) =>
  Effect.gen(function* () {
    const progress = yield* deps.store.track(
      id,
      allSessions.find((session) => session.id === id)?.title ?? "",
    );
    if (progress.done) return;
    const transcript = yield* deps.sessions.transcript(id);
    const prompts = transcript.entries.filter(
      (entry) => entry.type === "user",
    ).length;
    if (prompts <= progress.promptsSeen) return;

    const mustDecide = prompts >= PROMPTS_BEFORE_DECIDING;
    const labels = yield* deps.labels.current;
    // Pinned tags count as in use even while no session has them.
    const tagsInUse = [
      ...new Set([
        ...(yield* deps.pinnedTags.get),
        ...labels.flatMap((label) => label.tags),
      ]),
    ];
    const otherLabels = allSessions
      .filter((session) => session.id !== id)
      .map((session) => session.title);
    const { organizerInstructions } = yield* deps.settings.get;

    const answer = yield* deps.sessions
      .ask(
        buildOrganizerPrompt({
          instructions: organizerInstructions,
          conversation: conversationText(transcript.entries),
          otherLabels,
          tagsInUse,
          mustDecide,
        }),
        organizerAnswerJsonSchema,
      )
      .pipe(Effect.flatMap(decodeAnswer), Effect.option);
    if (answer._tag === "None" || (!answer.value.ready && !mustDecide)) {
      if (answer._tag === "None")
        yield* Effect.logWarning("The organizer got no answer", {
          sessionId: id,
        });
      yield* deps.store.record(id, { ...progress, promptsSeen: prompts });
      return;
    }

    const label = tidyLabel(answer.value.label);
    if (label !== "" && transcript.session.title === progress.firstTitle)
      yield* deps.sessions.rename(id, uniqueLabel(label, otherLabels));
    const tags = tidyTags(answer.value.tags, tagsInUse);
    if (tags.length > 0) yield* deps.labels.addTags(id, tags);
    yield* deps.store.record(id, {
      ...progress,
      done: true,
      promptsSeen: prompts,
    });
  });
