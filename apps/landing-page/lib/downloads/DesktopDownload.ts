export type DesktopDownload = {
  url: string
  label: string
  /** Short format label, such as ".deb". */
  format: string
  platform: "macos" | "windows" | "linux"
}
