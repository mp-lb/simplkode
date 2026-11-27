import * as Schema from "effect/Schema";
import { ModelChoice } from "../provider/ModelChoice.ts";
import { Access } from "./Access.ts";
import { SessionId } from "./SessionId.ts";
import { SessionStatus } from "./SessionStatus.ts";

/** What a list of sessions shows about each one. */
export const Session = Schema.Struct({
  id: SessionId,
  title: Schema.String,
  status: SessionStatus,
  model: ModelChoice,
  access: Access,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
export type Session = typeof Session.Type;
