export type DesktopDownload = {
  url: string
  label: string
  /** The installer's file extension, such as ".deb". */
  extension: string
  platform: "macos" | "windows" | "linux"
  format?: "deb" | "rpm" | "appimage"
  arch?: "arm64" | "x64"
}
