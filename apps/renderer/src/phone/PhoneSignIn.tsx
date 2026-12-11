import { MapLabSignedOut } from "@/components/maplab-signed-out"
import { phoneAccount } from "./phoneAccount"

/** What the page shows before it's signed in. */
export function PhoneSignIn() {
  return (
    <MapLabSignedOut
      className="min-h-dvh"
      product="simplkode"
      description="Sign in with the MAP Lab account you use in simplkode on your computer, and turn on remote kontrol there."
      onSignIn={() => phoneAccount.signIn("/")}
    />
  )
}
