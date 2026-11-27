import { getDesktop } from "./getDesktop"
import { SessionsScreen } from "./sessions/SessionsScreen"

export function App() {
  return (
    <div className="flex h-svh flex-col">
      {getDesktop() ? (
        <SessionsScreen />
      ) : (
        <main className="flex flex-1 items-center justify-center p-6">
          <p role="alert">Open Simplcode in the desktop app.</p>
        </main>
      )}
    </div>
  )
}
