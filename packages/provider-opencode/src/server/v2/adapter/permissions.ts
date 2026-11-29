import * as Digest from "effect/crypto/Digest";
import * as Effect from "effect/Effect";
import * as Hex from "effect/encoding/Hex";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { Permission } from "@opencode/client/effect";
import {
  ORCHESTRATION_MCP_SERVER_NAME,
} from "@mp-lb/simplcode-provider-core/server/orchestrationInstructions";

export type Rule = Permission.Rule;

export type RulesPolicy = Pick<
  ProviderAdapter.ProviderAdapterRuntimePolicy,
  "runtimeMode" | "interactionMode" | "workspace"
>;

const rule = (action: string, effect: Rule["effect"]): Rule => ({ action, resource: "*", effect });

/** OpenCode hides tools for names over 64 chars and rejects names over 100; hash long thread IDs. */
export const orchestrationMcpServerName = Effect.fn("orchestrationMcpServerName")(function* (
  threadId: string,
) {
  const name = `${ORCHESTRATION_MCP_SERVER_NAME}-${threadId.replaceAll(/[^a-zA-Z0-9_-]/g, "_")}`;
  if (name.length <= 64) return name;
  const crypto = yield* Digest.Digest;
  const digest = yield* crypto
    .digest(Digest.sha256, new TextEncoder().encode(threadId))
    .pipe(Effect.orDie);
  return `${ORCHESTRATION_MCP_SERVER_NAME}-${Hex.encode(digest).slice(0, 16)}`;
});

// Last match wins: deny all threads' Simplcode servers, then allow only this thread's.
const mcpRules = (mcpServerName: string | null): ReadonlyArray<Rule> =>
  mcpServerName === null
    ? []
    : [
        { action: `${ORCHESTRATION_MCP_SERVER_NAME}-*`, resource: "*", effect: "deny" },
        { action: `${mcpServerName}_*`, resource: "*", effect: "allow" },
      ];

export const sessionRules = (
  policy: RulesPolicy,
  paths: ReadonlyArray<Rule>,
  grants: ReadonlyArray<Rule>,
  mcpServerName: string | null,
): ReadonlyArray<Rule> => [
  ...(policy.runtimeMode === "full-access"
    ? [rule("*", "allow")]
    : [
        rule("shell", "ask"),
        rule("edit", policy.runtimeMode === "auto-accept-edits" ? "allow" : "ask"),
        rule("external_directory", "ask"),
        // The thread's other folders count as workspace; `edit` still decides whether writes ask.
        // A glob character in the path would allow sibling folders, so such a root keeps asking.
        ...(policy.workspace?.extraRoots ?? [])
          .filter((root) => !/[*?]/.test(root))
          .map((root): Rule => ({
            action: "external_directory",
            resource: `${root.replace(/\/$/, "")}/*`,
            effect: "allow",
          })),
      ]),
  ...grants,
  ...paths,
  ...mcpRules(mcpServerName),
];

export const sameRules = (left: ReadonlyArray<Rule> | undefined, right: ReadonlyArray<Rule>) =>
  left?.length === right.length &&
  left.every(
    (entry, index) =>
      entry.action === right[index]?.action &&
      entry.resource === right[index]?.resource &&
      entry.effect === right[index]?.effect,
  );

export const agentPaths = (rules: ReadonlyArray<Rule>) =>
  rules.filter(
    (entry) =>
      entry.effect === "allow" &&
      entry.resource !== "*" &&
      (entry.action === "edit" || entry.action === "external_directory"),
  );
