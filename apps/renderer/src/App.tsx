import { TooltipProvider } from "@/components/ui/tooltip"
import { getDesktop } from "./getDesktop"
import { connectSessions } from "./server/connectSessions"
import { SessionsConnectionProvider } from "./server/SessionsConnectionProvider"
import { SessionsDataProvider } from "./sessions/data/SessionsDataProvider"
import { DraftsProvider } from "./sessions/drafts/DraftsProvider"
import { JobsProvider } from "./jobs/JobsProvider"
import { KickoffProvider } from "./sessions/kickoff/KickoffProvider"
import { SessionsScreen } from "./sessions/SessionsScreen"
import { OnboardingGate } from "./onboarding/OnboardingGate"
import { StartupGate } from "./StartupGate"
import { Toolbar } from "./toolbar/Toolbar"

/**
 * The window: a full-screen loading state while the local server connects and
 * sends the initial chat list, then onboarding the first time, and otherwise
 * the toolbar (which is also the title bar) and sessions.
 */
export function App() {
  const desktop = getDesktop()
  const server = desktop?.server

  if (!server) {
    return (
      <main className="flex h-svh items-center justify-center p-6">
        <p role="alert">Open simplkode in the desktop app.</p>
      </main>
    )
  }

  return (
    <SessionsConnectionProvider connect={() => connectSessions(server)}>
      <SessionsDataProvider>
        <DraftsProvider>
          <JobsProvider>
            <TooltipProvider>
              <StartupGate>
                <OnboardingGate>
                  {/* Above the toolbar, whose job center follows kick-offs. */}
                  <KickoffProvider>
                    <div className="flex h-svh flex-col">
                      <Toolbar />
                      <SessionsScreen />
                    </div>
                  </KickoffProvider>
                </OnboardingGate>
              </StartupGate>
            </TooltipProvider>
          </JobsProvider>
        </DraftsProvider>
      </SessionsDataProvider>
    </SessionsConnectionProvider>
  )
}
