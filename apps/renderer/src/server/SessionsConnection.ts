import type { SessionsClient } from "@mp-lb/simplcode-sessions"

/** A live connection to the local server's sessions interface. */
export type SessionsConnection = {
  readonly client: SessionsClient
  /** Attachment and upload URLs are relative to this. */
  readonly httpBaseUrl: string
}
