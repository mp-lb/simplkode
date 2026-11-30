import type { Engine } from "./engine/Engine.ts";
import type { Uploads } from "./makeUploads.ts";

/** What every sessions call needs: the engine, and attachments awaiting a prompt. */
export interface SessionsDeps {
  readonly engine: Engine;
  /** Prepared uploads by attachment id, kept across restarts. */
  readonly uploads: Uploads;
}
