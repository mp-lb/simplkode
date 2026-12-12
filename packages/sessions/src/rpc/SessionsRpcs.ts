import * as Rpc from "effect/rpc/Rpc";
import * as RpcGroup from "effect/rpc/RpcGroup";
import * as Schema from "effect/Schema";
import { FeedEvent } from "../feed/FeedEvent.ts";
import { Delivery } from "../prompt/Delivery.ts";
import { Prompt } from "../prompt/Prompt.ts";
import { Upload } from "../prompt/Upload.ts";
import { UploadRequest } from "../prompt/UploadRequest.ts";
import { ModelChoice } from "../provider/ModelChoice.ts";
import { Provider } from "../provider/Provider.ts";
import { ProviderCommands } from "../provider/ProviderCommands.ts";
import { ProviderId } from "../provider/ProviderId.ts";
import { RequestId } from "../requests/RequestId.ts";
import { RequestResponse } from "../requests/RequestResponse.ts";
import { SecretAnswer } from "../requests/SecretAnswer.ts";
import { Access } from "../session/Access.ts";
import { Session } from "../session/Session.ts";
import { SessionId } from "../session/SessionId.ts";
import { SessionTitle } from "../session/SessionTitle.ts";
import { QueuedPromptId } from "../transcript/QueuedPromptId.ts";
import { TranscriptEvent } from "../transcript/TranscriptEvent.ts";
import { TokenUsage } from "../usage/TokenUsage.ts";
import { CommandId } from "./CommandId.ts";
import { SessionError } from "./SessionError.ts";

/**
 * Everything a client can do with sessions. A session runs one agent in its
 * own working folder; clients never choose or see that folder.
 *
 * Every call that changes a session takes an optional `commandId` (and
 * `start` and `import` an `id`) made by the client: the computer carries a
 * command out once, and a repeat gets the same outcome, so clients retry
 * freely and never have to guess whether something happened.
 */
export const SessionsRpcs = RpcGroup.make(
  /**
   * Starts a session with its first prompt. `access` defaults to `full`.
   * With `id` (a random UUID the client made), starting again with the same
   * id returns that session instead of making another, so a client can
   * retry a start whose answer it never got.
   */
  Rpc.make("start", {
    payload: {
      id: Schema.optional(SessionId),
      prompt: Prompt,
      model: ModelChoice,
      access: Schema.optional(Access),
      /**
       * Standing instructions for the agent, beside its own (say, which
       * folders to work in). Not part of the prompt: they're written to the
       * session's working folder as `AGENTS.md` and `CLAUDE.md`, which the
       * agent harnesses read for themselves.
       */
      instructions: Schema.optional(Schema.String),
      /**
       * Absolute paths of folders the agent works in besides its own (say,
       * the repos it works on). Its harness treats them as part of its
       * workspace: under `edits`, file edits there go through without
       * asking, while edits elsewhere ask. Reading is never limited to them.
       */
      folders: Schema.optional(Schema.Array(Schema.String)),
      /** Its title; the start of the prompt when left out. */
      title: Schema.optional(Schema.NonEmptyString),
    },
    success: SessionId,
    error: SessionError,
  }),
  /**
   * Starts a session from an agent's existing conversation, so the next
   * prompt carries on from there. The session shows the earlier messages as
   * plain text. Only Claude for now: `transcript` is the path of a Claude Code
   * transcript (`<session id>.jsonl`), which is copied and never changed.
   */
  Rpc.make("import", {
    payload: {
      /** As `start`'s: importing again with the same id returns that session. */
      id: Schema.optional(SessionId),
      transcript: Schema.NonEmptyString,
      model: ModelChoice,
      title: Schema.optional(Schema.NonEmptyString),
      access: Schema.optional(Access),
    },
    success: SessionId,
    error: SessionError,
  }),
  /**
   * Sends a follow-up prompt. While the agent works, it steers the agent, or
   * waits for the next turn with `delivery: "queue"`.
   */
  Rpc.make("send", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      prompt: Prompt,
      delivery: Schema.optional(Delivery),
    },
    error: SessionError,
  }),
  /** Removes a prompt from the queue without sending it. */
  Rpc.make("unqueue", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      queuedId: QueuedPromptId,
    },
    error: SessionError,
  }),
  /** Sends a queued prompt now: into the current turn, or as a new one. */
  Rpc.make("sendNow", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      queuedId: QueuedPromptId,
    },
    error: SessionError,
  }),
  /**
   * Rewinds the conversation to a checkpoint from the feed, as T3 Code's
   * "Edit from here" does: the turns after it are discarded, and files stay
   * as they are. Answers once the agent has rewound.
   */
  Rpc.make("rewind", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      checkpointId: Schema.String,
      scopeId: Schema.String,
    },
    error: SessionError,
  }),
  /** Stops the agent's current work. The session stays open for more prompts. */
  Rpc.make("stop", {
    payload: { commandId: Schema.optional(CommandId), id: SessionId },
    error: SessionError,
  }),
  /**
   * Deletes a session for good: stops it, and removes it with its
   * subagents, the engine's records of them and its chat folder. The
   * provider's own transcript (such as Claude's) is left where it is.
   */
  Rpc.make("delete", {
    payload: { commandId: Schema.optional(CommandId), id: SessionId },
    error: SessionError,
  }),
  /** Answers something the agent asked. */
  Rpc.make("respond", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      requestId: RequestId,
      response: RequestResponse,
    },
    error: SessionError,
  }),
  /**
   * Answers or declines a secret the agent asked for in a card (`requestId`
   * is the card's id in the feed). The agent gets files holding the values,
   * never the values themselves.
   */
  Rpc.make("answerSecret", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      requestId: RequestId,
      answer: SecretAnswer,
    },
    error: SessionError,
  }),
  /** Changes the model or access level, from the next turn, or renames the session. */
  Rpc.make("update", {
    payload: {
      commandId: Schema.optional(CommandId),
      id: SessionId,
      model: Schema.optional(ModelChoice),
      access: Schema.optional(Access),
      title: Schema.optional(SessionTitle),
    },
    error: SessionError,
  }),
  /** Every session, newest first, re-sent whenever any of them changes. */
  Rpc.make("list", {
    success: Schema.Array(Session),
    stream: true,
  }),
  /** One session's transcript: a snapshot, then each change to it. */
  Rpc.make("watch", {
    payload: { id: SessionId },
    success: TranscriptEvent,
    error: SessionError,
    stream: true,
  }),
  /**
   * What the T3-like feed is built from: a snapshot, then each change. It uses
   * the engine's types, unlike the rest of this interface; see `FeedState`.
   * It holds the most recent history, plus `earlierPages` older pages.
   */
  Rpc.make("watchFeed", {
    payload: {
      id: SessionId,
      earlierPages: Schema.optional(
        Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
      ),
    },
    success: FeedEvent,
    error: SessionError,
    stream: true,
  }),
  /**
   * Tokens agents used today and over the last 7 and 30 days, re-sent as
   * turns finish (and as the day turns over).
   */
  Rpc.make("tokenUsage", {
    success: TokenUsage,
    stream: true,
  }),
  /** The providers on this machine and their models, re-sent when they change. */
  Rpc.make("providers", {
    success: Schema.Array(Provider),
    stream: true,
  }),
  /**
   * User-invocable skills and slash commands for `provider`, combining
   * machine-wide entries with any discovered inside `folders` (absolute paths).
   */
  Rpc.make("commands", {
    payload: {
      provider: ProviderId,
      folders: Schema.optional(Schema.Array(Schema.String)),
    },
    success: ProviderCommands,
    error: SessionError,
  }),
  /**
   * A short-lived URL, relative to the server, for an image or video on this
   * machine, so clients can show one an agent mentions by path (absolute, or
   * under `~/`). Other kinds of file are refused.
   */
  Rpc.make("fileUrl", {
    payload: { path: Schema.NonEmptyString },
    success: Schema.String,
    error: SessionError,
  }),
  /**
   * Asks a model a one-off question, outside any session, and returns its
   * answer: JSON matching `schema` (a JSON Schema). The prompt should also
   * describe that JSON, as not every provider can be held to a schema.
   * Without a model, the server's text generation model answers.
   */
  Rpc.make("ask", {
    payload: {
      prompt: Schema.NonEmptyString,
      schema: Schema.Record(Schema.String, Schema.Unknown),
      model: Schema.optional(ModelChoice),
    },
    success: Schema.Unknown,
    error: SessionError,
  }),
  /** Prepares an attachment; the client then sends its bytes to the upload URL. */
  Rpc.make("prepareUpload", {
    payload: UploadRequest,
    success: Upload,
    error: SessionError,
  }),
);
