import type { DesktopDownload } from "@mplb/desktop-kit/downloads"

export const platformNames: Record<DesktopDownload["platform"], string> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
}
