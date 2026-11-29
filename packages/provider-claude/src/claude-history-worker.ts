// Reads a saved Claude session's messages in its own process, so a custom
// CLAUDE_CONFIG_DIR never leaks into the server's environment. Spawned by
// runClaudeWorker (src/server/adapter/history.ts) when a session resumes.
import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";

const [method, sessionId, rawOptions] = process.argv.slice(2);

if (method !== "getSessionMessages") {
  throw new Error(`Unknown Claude history operation: ${method ?? "(none)"}`);
}
if (!sessionId) throw new Error("Claude history session id is required.");

const options = JSON.parse(rawOptions ?? "{}") as { readonly dir?: string };
const messages = await getSessionMessages(
  sessionId,
  options.dir === undefined ? {} : { dir: options.dir },
);
process.stdout.write(JSON.stringify(messages));
