import { Button } from "@/components/ui/button"
import { startSignIn } from "./startSignIn"

/** What the page shows before it's signed in. */
export function PhoneSignIn() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-lg font-medium">Simplcode</h1>
      <p className="text-sm text-muted-foreground">
        Sign in with the MAP Lab account you use in Simplcode on your computer,
        and turn on remote control there.
      </p>
      <Button onClick={startSignIn}>Sign in with MAP Lab</Button>
    </main>
  )
}
