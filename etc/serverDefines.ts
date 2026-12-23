import { readFileSync } from "node:fs";

// Both server bundles build from their app directory and ship without workspace sources.
export const serverDefines = {
  __SIMPLKODE_AGENT_CONTEXT__: JSON.stringify(
    readFileSync("../../packages/provider-core/src/server/agent-context.md", "utf8"),
  ),
};
