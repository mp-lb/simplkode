import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import type { EngineClient } from "../ws.ts";

/** What every sessions call needs: the engine, and attachments awaiting a prompt. */
export interface SessionsDeps {
  readonly engine: EngineClient;
  /** Uploads by attachment id, kept until the server stops. */
  readonly uploads: Map<string, ChatAttachment>;
}
