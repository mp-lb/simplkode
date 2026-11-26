import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DevBanner } from "./DevBanner"
import { getDevBuild } from "./getDevBuild"
import { UpdatesDialog } from "./UpdatesDialog"
import { useGreeting } from "./useGreeting"

export function App() {
  const greeting = useGreeting("Simplcode")

  return (
    <div className="flex min-h-svh flex-col">
      <DevBanner />
      <header className="flex items-center justify-between border-b px-4 py-2">
        <span className="font-medium">
          🎼 Simplcode{getDevBuild() ? " Dev" : ""}
        </span>
        <UpdatesDialog />
      </header>
      <main className="flex flex-1 items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Desktop connection</CardTitle>
            <CardDescription>
              The renderer asks the main process for a greeting over IPC.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {greeting.status === "loading" ? (
              <p role="status">Loading…</p>
            ) : greeting.status === "error" ? (
              <div className="flex flex-col items-start gap-2">
                <p role="alert">{greeting.message}</p>
                <Button variant="outline" onClick={greeting.retry}>
                  Retry
                </Button>
              </div>
            ) : (
              <p data-testid="greeting">{greeting.message}</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
