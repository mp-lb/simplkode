import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { App } from "./App"
import { AppErrorGuard } from "./errors/AppErrorGuard"
import { ThemeSync } from "./theme/ThemeSync"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <AppErrorGuard>
      <App />
    </AppErrorGuard>
  </StrictMode>
)
