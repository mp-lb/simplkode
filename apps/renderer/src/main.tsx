import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { App } from "./App"
import { ThemeProvider } from "@/components/theme-provider"
import { startI18n, whenLocaleReady } from "~/i18n/runtime"

// T3 Code's i18n (its ported code reads translated messages) must be set up
// before the first render; English resolves without loading anything.
startI18n()

void whenLocaleReady().then(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </StrictMode>
  )
)
