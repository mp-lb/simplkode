import { Button } from "@/components/ui/button"
import { ErrorState } from "@/components/ui-states/ui-states"

/**
 * What the window shows instead of going blank when rendering throws: the
 * error, a retry that keeps the page as it is, and a full reload.
 */
export function AppErrorScreen({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <main className="grid h-svh w-full place-items-center bg-background p-6 [-webkit-app-region:drag]">
      <div className="[-webkit-app-region:no-drag]">
        <ErrorState
          title="Something went wrong"
          description={error.message}
          action={
            <div className="flex justify-center gap-2">
              <Button onClick={reset} type="button" variant="outline">
                Try again
              </Button>
              <Button onClick={() => window.location.reload()} type="button">
                Reload
              </Button>
            </div>
          }
        />
      </div>
    </main>
  )
}
