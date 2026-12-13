import type { Lock } from "@mp-lb/simplkode-app";
import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import type { Locks } from "../../../app/locks/makeLocks.ts";
import type { McpInvocationScope } from "../../McpInvocationContext.ts";
import { callerSessionId } from "../callerSessionId.ts";
import type { ChatNames } from "../session/ChatNames.ts";
import type { LockInput } from "./LockInput.ts";
import type { LockResult, LockView } from "./LockResult.ts";

const invalid = (message: string) =>
  new OrchestratorMcpFailure({ code: "invalid_request", message });

const ordinal = (place: number) =>
  place === 1
    ? "next"
    : `${place}${place === 2 ? "nd" : place === 3 ? "rd" : "th"} in line`;

/** Runs one `lock` call for the calling chat. */
export const runLockAction = (
  deps: { readonly locks: Locks; readonly names: Pick<ChatNames, "get"> },
  scope: McpInvocationScope,
  input: LockInput,
): Effect.Effect<LockResult, OrchestratorMcpFailure> =>
  Effect.gen(function* () {
    const me = yield* callerSessionId(scope, "lock");

    const view = (lock: Lock) =>
      Effect.gen(function* () {
        const holder = lock.holder?.sessionId;
        const place = lock.queue.findIndex((claim) => claim.sessionId === me);
        return {
          name: lock.name,
          description: lock.description,
          heldBy:
            holder === undefined
              ? null
              : holder === me
                ? "you"
                : yield* deps.names
                    .get(holder)
                    .pipe(Effect.orElseSucceed(() => "another chat")),
          waiting: lock.queue.length,
          yourPlace: place === -1 ? null : place + 1,
        } satisfies LockView;
      });

    const views = (names?: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        const all = yield* deps.locks.current;
        return yield* Effect.forEach(
          all.filter(
            (lock) => names === undefined || names.includes(lock.name),
          ),
          view,
        );
      });

    if (input.action === "list") {
      const locks = yield* views();
      return {
        outcome:
          locks.length === 0
            ? "There are no locks yet."
            : `${locks.length} lock(s).`,
        locks,
      };
    }

    const name = input.name;
    if (name === undefined)
      return yield* invalid(`${input.action} needs the lock's name.`);
    const unknown = Effect.gen(function* () {
      const locks = yield* views();
      return yield* invalid(
        `There's no lock named "${name}". Existing locks: ${
          locks
            .map((lock) => `${lock.name} (${lock.description})`)
            .join("; ") || "none"
        }. Create one only if none of these fits.`,
      );
    });

    switch (input.action) {
      case "create": {
        if (input.description === undefined)
          return yield* invalid(
            "create needs a description of what the lock guards.",
          );
        const created = yield* deps.locks.create(name, input.description);
        if (!created)
          return yield* invalid(
            `A lock named "${name}" exists already: request it instead.`,
          );
        return {
          outcome: `Created the lock ${name}. Request it to take it.`,
          locks: yield* views([name]),
        };
      }
      case "request": {
        const outcome = yield* deps.locks.request(name, me, input.note ?? "");
        if (outcome === null) return yield* unknown;
        return {
          outcome:
            outcome.kind === "held"
              ? `You hold ${name}. Release it as soon as you're done.`
              : `${name} is taken; you're ${ordinal(outcome.place)}. End your turn now: simplkode wakes you when the lock is yours.`,
          locks: yield* views([name]),
        };
      }
      case "release": {
        const before = (yield* deps.locks.current).find(
          (lock) => lock.name === name,
        );
        if (before === undefined) return yield* unknown;
        const held = before.holder?.sessionId === me;
        const queued = before.queue.some(
          (claim: { sessionId: SessionId }) => claim.sessionId === me,
        );
        if (!held && !queued)
          return {
            outcome: `You didn't hold or wait for ${name}.`,
            locks: yield* views([name]),
          };
        yield* deps.locks.release(name, me);
        return {
          outcome: held ? `Released ${name}.` : `Left the queue for ${name}.`,
          locks: yield* views([name]),
        };
      }
    }
  });
