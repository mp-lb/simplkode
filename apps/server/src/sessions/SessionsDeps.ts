import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import type { Engine } from "./engine/Engine.ts";

/** What every sessions call needs: the engine, and attachments awaiting a prompt. */
export interface SessionsDeps {
  readonly engine: Engine;
  /** Uploads by attachment id, kept until the server stops. */
  readonly uploads: Map<string, ChatAttachment>;
}
