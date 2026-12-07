import "./storage/legacyStorage"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { App } from "./App"
import { ThemeSync } from "./theme/ThemeSync"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <App />
  </StrictMode>
)
