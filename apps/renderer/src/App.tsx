import { TooltipProvider } from "@/components/ui/tooltip"
import { DevBanner } from "./DevBanner"
import { getDesktop } from "./getDesktop"
import { SessionsConnectionProvider } from "./server/SessionsConnectionProvider"
import { SessionsScreen } from "./sessions/SessionsScreen"
import { Toolbar } from "./toolbar/Toolbar"

/**
 * The window: a dev build's banner across the top, the toolbar, then the
 * local server's sessions.
 */
export function App() {
  const desktop = getDesktop()

  if (!desktop) {
    return (
      <main className="flex h-svh items-center justify-center p-6">
        <p role="alert">Open Simplcode in the desktop app.</p>
      </main>
    )
  }

  return (
    <SessionsConnectionProvider server={desktop.server}>
      <TooltipProvider>
        <div className="flex h-svh flex-col">
          <DevBanner />
          <Toolbar />
          <SessionsScreen />
        </div>
      </TooltipProvider>
    </SessionsConnectionProvider>
  )
}
