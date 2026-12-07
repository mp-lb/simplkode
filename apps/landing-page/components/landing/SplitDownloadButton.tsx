"use client"

import { ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { DesktopDownload } from "@/lib/downloads/DesktopDownload"
import { platformNames } from "@/lib/downloads/platformNames"

const itemClassName = "px-3 py-2 text-[13px]"

/** The recommended download, with a menu of every installer beside it. */
export function SplitDownloadButton({
  downloads,
  recommended,
  releaseUrl,
}: {
  downloads: readonly DesktopDownload[]
  recommended: DesktopDownload | undefined
  releaseUrl: string
}) {
  return (
    <div className="flex">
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
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label="Choose a desktop download"
            className="h-12 w-11 border-l-primary-foreground/25 hover:bg-primary/85"
          >
            <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-64">
          {downloads.map((download) => (
            <DropdownMenuItem
              key={download.url}
              asChild
              className={itemClassName}
            >
              <a href={download.url}>{download.label}</a>
            </DropdownMenuItem>
          ))}
          {downloads.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem asChild className={itemClassName}>
            <a href={releaseUrl}>All downloads</a>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
