"use client"

import type { DesktopDownload } from "@mp-lb/desktop-kit/downloads"
import { recommendDesktopDownload } from "@/lib/downloads/recommendDesktopDownload"

import { SplitDownloadButton } from "./SplitDownloadButton"
import { useMacArch } from "./useMacArch"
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
  const recommended = recommendDesktopDownload(
    downloads,
    useUserAgent(),
    useMacArch()
  )

  const formats = recommended
    ? downloads.filter(
        ({ platform, arch }) =>
          platform === recommended.platform && arch === recommended.arch
      )
    : downloads

  return (
    <div
      id="download"
      className="flex w-fit scroll-mt-8 flex-col items-center gap-3 lg:justify-self-end"
    >
      <SplitDownloadButton
        downloads={downloads}
        recommended={recommended}
        releaseUrl={releaseUrl}
      />
      <p className="font-mono text-[13px] text-muted-foreground">
        {downloads.length ? (
          <>
            {version && `v${version}`}
            {formats.map((download) => (
              <span key={download.url}>
                {" · "}
                <a
                  href={download.url}
                  title={download.label}
                  className="transition-colors hover:text-foreground"
                >
                  {download.extension}
                </a>
              </span>
            ))}
          </>
        ) : (
          "Downloads are currently unavailable."
        )}
      </p>
      {downloads.some(({ format }) => format === "rpm") && (
        <a
          className="text-sm underline underline-offset-4"
          href="https://mplb.dev/linux.html"
        >
          Linux installation and RPM verification
        </a>
      )}
    </div>
  )
}
