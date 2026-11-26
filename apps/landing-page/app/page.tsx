import { Button } from "@/components/ui/button"

const downloadUrl =
  process.env.NEXT_PUBLIC_DOWNLOAD_URL ??
  "https://github.com/mp-lb/releases/releases"

export default function Page() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <div className="flex max-w-md min-w-0 flex-col gap-4 text-center">
        <h1 className="text-3xl font-medium">🎼 Simplcode</h1>
        <p className="text-muted-foreground">A coding agent orchestrator.</p>
        <div>
          <Button asChild>
            <a href={downloadUrl}>Download for desktop</a>
          </Button>
        </div>
      </div>
    </main>
  )
}
