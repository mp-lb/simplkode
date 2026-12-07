import type { DesktopDownload } from "./DesktopDownload"

export const platformNames: Record<DesktopDownload["platform"], string> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
}
