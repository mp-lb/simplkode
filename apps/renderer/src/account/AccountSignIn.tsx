import type { FleetState } from "@mp-lb/simplkode-app"
import { Button } from "@/components/ui/button"
import { useFleetCalls } from "../fleet/useFleetCalls"

/** Signing in to a MAP Lab account, in the browser, with what it's for. */
export function AccountSignIn({
  state,
  reason,
}: {
  state: FleetState["account"]
  /** What signing in is for. */
  reason: string
}) {
  const { signIn } = useFleetCalls()

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground">{reason}</p>
      {state.error ? <p className="text-destructive">{state.error}</p> : null}
      <Button
        size="sm"
        className="self-start"
        disabled={state.signingIn}
        onClick={signIn}
      >
        {state.signingIn
          ? "Finish signing in in your browser…"
          : "Sign in with MAP Lab"}
      </Button>
      {state.signInUrl ? (
        <p className="text-xs text-muted-foreground">
          Browser didn't open?{" "}
          <a
            href={state.signInUrl}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            Open the sign-in page
          </a>
        </p>
      ) : null}
    </div>
  )
}
