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
        <h1 className="text-[clamp(3rem,9vw,5.25rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
          The quiet console <br className="hidden sm:block" />
          for coding agents.
        </h1>
        <p className="mt-8 max-w-[44rem] text-lg leading-relaxed text-muted-foreground sm:text-xl">
          One desktop console for Claude Code, OpenCode and Antigravity.{" "}
          <br className="hidden sm:block" />
          It tells you which agent needs your attention, and keeps the rest
          quiet.
        </p>
      </div>
      <HeroDownload {...release} />
    </Container>
  )
}
