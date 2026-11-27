import { AppAtomRegistryProvider } from "~/rpc/atomRegistry"
import { I18nProvider } from "~/i18n/I18nProvider"
import { getDesktop } from "./getDesktop"
import { SessionsScreen } from "./sessions/SessionsScreen"

/** The window: T3 Code's state (atoms, i18n) around Simplcode's screens. */
export function App() {
  if (!getDesktop()) {
    return (
      <main className="flex h-svh items-center justify-center p-6">
        <p role="alert">Open Simplcode in the desktop app.</p>
      </main>
    )
  }

  return (
    <I18nProvider>
      <AppAtomRegistryProvider>
        <div className="flex h-svh flex-col">
          <SessionsScreen />
        </div>
      </AppAtomRegistryProvider>
    </I18nProvider>
  )
}
