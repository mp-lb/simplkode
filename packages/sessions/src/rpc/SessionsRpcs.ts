import * as Rpc from "effect/rpc/Rpc";
import * as RpcGroup from "effect/rpc/RpcGroup";
import * as Schema from "effect/Schema";
import { Prompt } from "../prompt/Prompt.ts";
import { Upload } from "../prompt/Upload.ts";
import { UploadRequest } from "../prompt/UploadRequest.ts";
import { ModelChoice } from "../provider/ModelChoice.ts";
import { Provider } from "../provider/Provider.ts";
import { RequestId } from "../requests/RequestId.ts";
import { RequestResponse } from "../requests/RequestResponse.ts";
import { Access } from "../session/Access.ts";
import { Session } from "../session/Session.ts";
import { SessionId } from "../session/SessionId.ts";
import { TranscriptEvent } from "../transcript/TranscriptEvent.ts";
import { SessionError } from "./SessionError.ts";

/**
 * Everything a client can do with sessions. A session runs one agent in its
 * own working folder; clients never choose or see that folder.
 */
export const SessionsRpcs = RpcGroup.make(
  /** Starts a session with its first prompt. `access` defaults to `full`. */
  Rpc.make("sessions.start", {
    payload: {
      prompt: Prompt,
      model: ModelChoice,
      access: Schema.optional(Access),
    },
    success: SessionId,
    error: SessionError,
  }),
  /** Sends a follow-up prompt. While the agent works, it steers the agent. */
  Rpc.make("sessions.send", {
    payload: { id: SessionId, prompt: Prompt },
    error: SessionError,
  }),
  /** Stops the agent's current work. The session stays open for more prompts. */
  Rpc.make("sessions.stop", {
    payload: { id: SessionId },
    error: SessionError,
  }),
  /** Answers something the agent asked. */
  Rpc.make("sessions.respond", {
    payload: { id: SessionId, requestId: RequestId, response: RequestResponse },
    error: SessionError,
  }),
  /** Changes the model or access level; applies from the next turn. */
  Rpc.make("sessions.update", {
    payload: {
      id: SessionId,
      model: Schema.optional(ModelChoice),
      access: Schema.optional(Access),
    },
    error: SessionError,
  }),
  /** Every session, newest first, re-sent whenever any of them changes. */
  Rpc.make("sessions.list", {
    success: Schema.Array(Session),
    stream: true,
  }),
  /** One session's transcript: a snapshot, then each change to it. */
  Rpc.make("sessions.watch", {
    payload: { id: SessionId },
    success: TranscriptEvent,
    error: SessionError,
    stream: true,
  }),
  /** The providers on this machine and their models, re-sent when they change. */
  Rpc.make("sessions.providers", {
    success: Schema.Array(Provider),
    stream: true,
  }),
  /** Prepares an attachment; the client then sends its bytes to the upload URL. */
  Rpc.make("sessions.prepareUpload", {
    payload: UploadRequest,
    success: Upload,
    error: SessionError,
  }),
);
