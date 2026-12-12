import type { AppClient } from "@mp-lb/simplkode-app"
import type { SessionsClient } from "@mp-lb/simplkode-sessions"
import type { FleetView } from "../fleet/FleetView"

/**
 * A live connection to simplkode: the sessions interface and the app's own
 * calls, across the fleet's computers (see `fleetConnection`).
 */
export type SessionsConnection = {
  readonly client: SessionsClient
  /** The app's own calls, such as snoozing a session. */
  readonly app: AppClient
  /**
   * Attachment and upload URLs are relative to this. Null over remote
   * control, which carries only the sockets, not the server's HTTP.
   */
  readonly httpBaseUrl: string | null
  /** The computers behind it, when it spans the fleet. */
  readonly fleet?: FleetView
}
