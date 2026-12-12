import type { DesktopBridge } from "../DesktopBridge"
import { connectSessions } from "../server/connectSessions"
import type { SessionsConnection } from "../server/SessionsConnection"
import { fleetConnection } from "./fleetConnection"
import { windowFleetSource } from "./windowFleetSource"

/**
 * The window's connection: its own server, and through it every other
 * computer in the fleet, as one (see `fleetConnection`).
 */
export async function connectWindow(
  server: DesktopBridge["server"]
): Promise<SessionsConnection> {
  const local = connectSessions(server)
  const source = windowFleetSource(server, local)
  return fleetConnection({
    source,
    home: source.home,
    httpBaseUrl: server.httpBaseUrl,
  })
}
