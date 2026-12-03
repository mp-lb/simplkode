import type { Session, SessionId } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import type { PinnedTagsStore } from "../makePinnedTags.ts";
import type { SessionImportsStore } from "../makeSessionImports.ts";
import type { SessionLabelsStore } from "../makeSessionLabels.ts";
import type { OrganizerStore } from "./makeOrganizerStore.ts";
import type { OrganizerSessions } from "./OrganizerSessions.ts";
import { organizeSession } from "./organizeSession.ts";

/** How long a new session settles first, so an import is recorded as one before it's looked at. */
const SETTLE = "2 seconds";

/**
 * Labels and tags new sessions in the background, one at a time: whenever
 * the sessions change, each top-level session created since the organizer
 * started, not imported and not finished with, gets a look.
 */
export const runOrganizer = (deps: {
  readonly sessions: OrganizerSessions;
  readonly store: OrganizerStore;
  readonly labels: SessionLabelsStore;
  readonly settings: AppSettingsStore;
  readonly pinnedTags: PinnedTagsStore;
  readonly imports: SessionImportsStore;
}) =>
  Effect.gen(function* () {
    const latest = yield* Ref.make<ReadonlyArray<Session>>([]);
    const waiting = yield* Ref.make(new Set<SessionId>());
    const queue = yield* Queue.unbounded<SessionId>();

    const look = (id: SessionId) =>
      Effect.gen(function* () {
        yield* Effect.sleep(SETTLE);
        yield* Ref.update(waiting, (ids) => {
          const next = new Set(ids);
          next.delete(id);
          return next;
        });
        if (yield* deps.imports.isImported(id)) {
          const session = (yield* Ref.get(latest)).find((s) => s.id === id);
          const progress = yield* deps.store.track(id, session?.title ?? "");
          yield* deps.store.record(id, { ...progress, done: true });
          return;
        }
        yield* organizeSession(deps, id, yield* Ref.get(latest));
      }).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("The organizer couldn't look at a session", {
            sessionId: id,
            cause,
          }),
        ),
      );

    yield* Effect.forkScoped(
      Effect.forever(Effect.flatMap(Queue.take(queue), look)),
    );

    yield* deps.sessions.list.pipe(
      Stream.runForEach((sessions) =>
        Effect.gen(function* () {
          yield* Ref.set(latest, sessions);
          for (const session of sessions) {
            if (
              session.parentId !== null ||
              session.createdAt < deps.store.startedAt
            )
              continue;
            if ((yield* Ref.get(waiting)).has(session.id)) continue;
            if (yield* deps.store.isDone(session.id)) continue;
            yield* Ref.update(waiting, (ids) => new Set(ids).add(session.id));
            yield* Queue.offer(queue, session.id);
          }
        }),
      ),
    );
  });
