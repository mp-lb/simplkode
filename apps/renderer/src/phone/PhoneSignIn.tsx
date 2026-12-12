import { MapLabSignedOut } from "@/components/maplab-signed-out"
import { phoneAccount } from "./phoneAccount"

/** What the page shows before it's signed in. */
export function PhoneSignIn() {
  return (
    <MapLabSignedOut
      className="min-h-dvh"
      product="simplkode"
      description="Sign in with the MAP Lab account you use in simplkode on your computer."
      onSignIn={() => phoneAccount.signIn("/")}
    />
  )
}
