"use client"

import { Button } from "@/components/ui/button"
import type { DesktopDownload } from "@/lib/downloads/DesktopDownload"
import { platformNames } from "@/lib/downloads/platformNames"
import { recommendDesktopDownload } from "@/lib/downloads/recommendDesktopDownload"
import { siteLinks } from "@/lib/siteLinks"

import { useUserAgent } from "./useUserAgent"

export function HeroDownload({
  downloads,
  releaseUrl,
  version,
}: {
  downloads: readonly DesktopDownload[]
  releaseUrl: string
  version: string | undefined
}) {
  const recommended = recommendDesktopDownload(downloads, useUserAgent())

  const formats = recommended
    ? downloads.filter(({ platform }) => platform === recommended.platform)
    : downloads

  return (
    <div id="download" className="flex scroll-mt-8 flex-col gap-4 lg:items-end">
      <div className="flex flex-wrap gap-4">
        <Button
          asChild
          className="h-12 px-7 text-[17px] font-normal hover:bg-primary/85"
        >
          <a href={recommended?.url ?? releaseUrl}>
            {recommended
              ? `Download for ${platformNames[recommended.platform]}`
              : "Download"}
          </a>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-12 px-7 text-[17px] font-normal"
        >
          <a href={siteLinks.docs}>Read the docs</a>
        </Button>
      </div>
      <p className="font-mono text-[13px] text-muted-foreground">
        {downloads.length ? (
          <>
            {version}
            {formats.map((download) => (
              <span key={download.url}>
                {" · "}
                <a
                  href={download.url}
                  title={download.label}
                  className="transition-colors hover:text-foreground"
                >
                  {download.format}
                </a>
              </span>
            ))}
          </>
        ) : (
          "Downloads are currently unavailable."
        )}
      </p>
    </div>
  )
}
