import type { DesktopDownload } from "@mp-lb/desktop-kit/downloads"

export const platformNames: Record<DesktopDownload["platform"], string> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
}
