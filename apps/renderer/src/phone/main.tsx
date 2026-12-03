import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "../index.css"
import { ThemeSync } from "../theme/ThemeSync"
import { connectPhone } from "./connectPhone"
import { PhoneApp } from "./PhoneApp"
import { storedPairing } from "./storedPairing"

// Connected once, outside React, so StrictMode's double effects can't open a
// second connection (the relay would replace the first).
const pairing = storedPairing()
const remote = pairing ? connectPhone(pairing) : null

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <PhoneApp remote={remote} />
  </StrictMode>
)
