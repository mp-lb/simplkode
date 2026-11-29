import * as Duration from "effect/Duration";
import * as Schema from "effect/Schema";
import { defaultInstanceIdForDriver, ProviderDriverKind } from "@mp-lb/simplcode-contracts";

export const CLAUDE_PROVIDER = ProviderDriverKind.make("claudeAgent");

/** The query exited before the turn attached, so the prompt was never offered. */
export const CLAUDE_QUERY_ENDED_BEFORE_TURN_DETAIL =
  "Claude provider query ended before the turn could start.";

export const CLAUDE_AGENT_SDK_QUERY_PROTOCOL = "claude-agent-sdk.query" as const;

export const CLAUDE_DEFAULT_INSTANCE_ID = defaultInstanceIdForDriver(CLAUDE_PROVIDER);

export const CLAUDE_SCRIPT_EXTENSIONS = [".js", ".mjs", ".tsx", ".ts", ".jsx"];

// Claude can consume a subagent result before the launching turn ends, leaving
// its notification with no native wake turn to answer the continuation.
export const CLAUDE_WAKE_TURN_START_DEADLINE = "2 minutes";

// Claude Code flushes transcript writes every 100 ms, so a workflow member's
// reply can land after the progress frame that settles it. Its transcript
// stays the source of its answer this long after it settles.
export const WORKFLOW_MEMBER_TRANSCRIPT_FLUSH_MS = 500;

// A steer waits at most this long, from its request, for its foreground
// subagents to move to the background before it is sent.
export const BACKGROUND_MOVE_TIMEOUT_MS = 5_000;

// How long a Stop waits for the CLI to exit before the user is offered Force stop.
export const CLAUDE_STOP_CONFIRM_TIMEOUT_MS = 10_000;

// Matches the stderr tail the SDK keeps for a CLI it spawns itself.
export const CLAUDE_STDERR_TAIL_LENGTH = 2_048;

// The process group is killed on exit, so its stderr closes promptly.
export const CLAUDE_STDERR_DRAIN_TIMEOUT = Duration.seconds(1);

// The SDK leaves query() boot unbounded; it gets its own, longer deadline before MCP registration.
export const CLAUDE_BOOT_TIMEOUT = "5 minutes";

// The SDK has no control-request deadline; the CLI waits up to 30 s per MCP server.
export const CLAUDE_MCP_REGISTRATION_TIMEOUT = "90 seconds";

// How often a working CLI's process tree is recorded when no agent scope will stop what it leaves.
export const CLAUDE_DESCENDANT_POLL = "1 second";

export const CLAUDE_FORKED_SKILL_TRANSCRIPT_POLL = "1 second";

// Claude Code's refusal of bypassPermissions as root, which it explains only on stderr.
export const CLAUDE_ROOT_REFUSAL =
  "--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons";

// Claude Code's answer to a --resume whose session store is gone, as a result error and on stderr.
export const CLAUDE_CONVERSATION_NOT_FOUND = "No conversation found with session ID:";

export const encodeClaudeJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));
