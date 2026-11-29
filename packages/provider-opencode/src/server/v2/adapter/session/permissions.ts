import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import { Session } from "@opencode/client/effect";
import { causeErrorTag } from "@mp-lb/simplcode-shared/observability";
import {
  agentPaths,
  type Rule,
  type RulesPolicy,
  sameRules,
  sessionRules,
} from "../permissions.ts";
import type { ThreadState } from "../sessionState.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionThreads } from "./threads.ts";

/** Permission rules: the paths and rules each session's agent gets. */
export const makeOpenCode2SessionPermissions = (
  ctx: OpenCode2SessionInput & OpenCode2SessionState & OpenCode2SessionThreads,
) => {
  const { clientCell, mcpServerNameFor, rootOf } = ctx;
  const agentRules = new Map<string, ReadonlyMap<string, ReadonlyArray<Rule>>>();
  const pathsFor = Effect.fnUntraced(function* (
    directory: string,
    agents: ReadonlyArray<string>,
  ) {
    let known = agentRules.get(directory);
    if (known === undefined) {
      // A fresh server lists no agents for its first moments, like its models.
      const listed = yield* clientCell.value.agent.list({ location: { directory } }).pipe(
        Effect.repeat({
          until: (list) => list.data.length > 0,
          schedule: Schedule.spaced("250 millis"),
        }),
        Effect.timeout("5 seconds"),
        Effect.tapCause((cause) =>
          Effect.logWarning(
            "Could not list OpenCode agents; their path rules are skipped.",
            cause,
          ).pipe(Effect.annotateLogs({ errorTag: causeErrorTag(cause) })),
        ),
        Effect.option,
      );
      if (listed._tag === "None") return [];
      known = new Map(
        listed.value.data.map((agent) => [agent.id, agentPaths(agent.permissions)]),
      );
      agentRules.set(directory, known);
    }
    const paths = new Map<string, Rule>();
    for (const agent of agents) {
      for (const entry of known.get(agent) ?? []) {
        paths.set(`${entry.action}\u0000${entry.resource}`, entry);
      }
    }
    return [...paths.values()];
  });

  const rulesFor = Effect.fnUntraced(function* (
    thread: Pick<ThreadState, "directory" | "agent" | "grants">,
    policy: RulesPolicy,
    appThreadId: string | null,
  ) {
    const paths =
      policy.runtimeMode === "full-access" ? [] : yield* pathsFor(thread.directory, [thread.agent]);
    return sessionRules(
      policy,
      paths,
      policy.runtimeMode === "full-access" ? [] : thread.grants,
      appThreadId === null ? null : yield* mcpServerNameFor(appThreadId),
    );
  });

  const writeRules = Effect.fnUntraced(function* (state: ThreadState, policy: RulesPolicy) {
    const rules = yield* rulesFor(state, policy, rootOf(state).providerThread.appThreadId);
    if (!sameRules(state.rules, rules)) {
      yield* clientCell.value.session.update({
        sessionID: Session.ID.make(state.sessionId),
        permissions: rules,
      });
      state.rules = rules;
    }
    state.policy = policy;
  });
  return { agentRules, pathsFor, rulesFor, writeRules };
};

export type OpenCode2SessionPermissions = ReturnType<typeof makeOpenCode2SessionPermissions>;
