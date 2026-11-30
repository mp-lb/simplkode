import type { AppClient } from "@mp-lb/simplcode-app"
import type { SessionsClient } from "@mp-lb/simplcode-sessions"

/** A live connection to the local server: the sessions interface and the app's own calls. */
export type SessionsConnection = {
  readonly client: SessionsClient
  /** The app's own calls, such as snoozing a session. */
  readonly app: AppClient
  /** Attachment and upload URLs are relative to this. */
  readonly httpBaseUrl: string
}
