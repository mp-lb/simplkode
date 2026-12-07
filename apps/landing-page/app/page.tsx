import { DesktopDownloadButton } from "@/components/DesktopDownloadButton"
import { getDesktopDownloads } from "@/lib/getDesktopDownloads"

export const revalidate = 300

export default async function Page() {
  const { downloads, releaseUrl } = await getDesktopDownloads()

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <div className="flex max-w-md min-w-0 flex-col items-center gap-4 text-center">
        <h1 className="text-3xl font-medium">👾 Simplcode</h1>
        <p className="text-muted-foreground">A coding agent orchestrator.</p>
        <DesktopDownloadButton downloads={downloads} releaseUrl={releaseUrl} />
      </div>
    </main>
  )
}
