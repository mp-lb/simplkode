import type { getDesktopDownloads } from "@/lib/downloads/getDesktopDownloads"

import { Container } from "./Container"
import { HeroDownload } from "./HeroDownload"

export function Hero({
  release,
}: {
  release: Awaited<ReturnType<typeof getDesktopDownloads>>
}) {
  return (
    <Container className="grid gap-10 pt-12 pb-14 sm:pt-14 lg:grid-cols-[1fr_auto] lg:items-end lg:pb-16">
      <div>
        <h1 className="max-w-[13ch] text-[clamp(3rem,9vw,5.25rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
          Watch every agent do the work.
        </h1>
        <p className="mt-8 max-w-[44rem] text-lg leading-relaxed text-muted-foreground sm:text-xl">
          One desktop console for Claude Code, OpenCode and Antigravity.{" "}
          <br className="hidden sm:block" />
          See who is running, who is stuck, and who needs you.
        </p>
      </div>
      <HeroDownload {...release} />
    </Container>
  )
}
