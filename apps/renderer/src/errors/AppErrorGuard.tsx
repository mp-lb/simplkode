import { AppErrorBoundary } from "@mp-lb/electron-kit/react"
import type { ReactNode } from "react"
import { AppErrorScreen } from "./AppErrorScreen"

/**
 * Catches any render error in the app, shows AppErrorScreen in its place and
 * logs it with its component stack (the desktop app writes renderer errors
 * to its own output).
 */
export function AppErrorGuard({ children }: { children: ReactNode }) {
  return (
    <AppErrorBoundary
      fallback={(props) => <AppErrorScreen {...props} />}
      onError={(error, info) =>
        console.error("Render error:", error, info.componentStack)
      }
    >
      {children}
    </AppErrorBoundary>
  )
}
