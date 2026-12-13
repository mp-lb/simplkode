import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "../index.css"
import { AppErrorGuard } from "../errors/AppErrorGuard"
import { ThemeSync } from "../theme/ThemeSync"
import { connectPhone } from "./connectPhone"
import { PhoneApp } from "./PhoneApp"
import { phoneAccount } from "./phoneAccount"

// Signed in (or just back from signing in), the phone connects once,
// outside React, so StrictMode's double effects can't open a second
// connection.
await phoneAccount.load()

const remote =
  phoneAccount.getState().status === "signed_in" ? connectPhone() : null

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeSync />
    <AppErrorGuard>
      <PhoneApp remote={remote} />
    </AppErrorGuard>
  </StrictMode>
)
