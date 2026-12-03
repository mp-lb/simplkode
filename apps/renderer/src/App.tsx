import { TooltipProvider } from "@/components/ui/tooltip"
import { getDesktop } from "./getDesktop"
import { connectSessions } from "./server/connectSessions"
import { SessionsConnectionProvider } from "./server/SessionsConnectionProvider"
import { SessionsScreen } from "./sessions/SessionsScreen"
import { Toolbar } from "./toolbar/Toolbar"

/**
 * The window: the toolbar (which is also the title bar), then the local
 * server's sessions.
 */
export function App() {
  const desktop = getDesktop()
  const server = desktop?.server

  if (!server) {
    return (
      <main className="flex h-svh items-center justify-center p-6">
        <p role="alert">Open Simplcode in the desktop app.</p>
      </main>
    )
  }

  return (
    <SessionsConnectionProvider connect={() => connectSessions(server)}>
      <TooltipProvider>
        <div className="flex h-svh flex-col">
          <Toolbar />
          <SessionsScreen />
        </div>
      </TooltipProvider>
    </SessionsConnectionProvider>
  )
}
