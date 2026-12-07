import "../storage/legacyStorage"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "../index.css"
import { ThemeSync } from "../theme/ThemeSync"
import { connectPhone } from "./connectPhone"
import { finishSignIn } from "./finishSignIn"
import { PhoneApp } from "./PhoneApp"
import { storedTokens } from "./storedTokens"

// Signed in (or just back from signing in), the phone connects once,
// outside React, so StrictMode's double effects can't open a second
// connection.
const signedIn = (await finishSignIn()) ?? storedTokens.read()
const remote = signedIn ? connectPhone() : null

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <PhoneApp remote={remote} />
  </StrictMode>
)
