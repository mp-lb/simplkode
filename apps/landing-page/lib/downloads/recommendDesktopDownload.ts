import type { DesktopDownload } from "@mp-lb/desktop-kit/downloads"

/**
 * Picks the installer for the visitor's OS, architecture and Linux distro.
 * Mac browsers don't say which chip they run on, so pass macArch when it's
 * known (see detectMacArch); otherwise show both options.
 */
export const recommendDesktopDownload = <
  Option extends Pick<DesktopDownload, "platform" | "format" | "arch">,
>(
  options: readonly Option[],
  userAgent: string,
  macArch?: DesktopDownload["arch"]
) => {
  if (/Android|iPhone|iPad|iPod|Mobile|CrOS/i.test(userAgent)) return undefined
  if (/Windows/i.test(userAgent) && !/ARM|aarch64/i.test(userAgent))
    return options.find(({ platform }) => platform === "windows")

  if (/Macintosh|Mac OS X/i.test(userAgent)) {
    if (!macArch) return undefined
    const mac = options.filter(({ platform }) => platform === "macos")

    const find = (arch: DesktopDownload["arch"]) =>
      mac.find((option) => (option.arch ?? "arm64") === arch)

    // Apple Silicon runs Intel builds through Rosetta; not the other way round.
    return macArch === "x64" ? find("x64") : (find("arm64") ?? find("x64"))
  }

  if (!/Linux/i.test(userAgent)) return undefined

  const arch = /aarch64|arm64/i.test(userAgent)
    ? "arm64"
    : /ARM/i.test(userAgent)
      ? undefined
      : "x64"

  const linux = options.filter(
    (option) => option.platform === "linux" && (option.arch ?? "x64") === arch
  )

  if (/Fedora|RHEL|Red Hat|CentOS|SUSE|Rocky|AlmaLinux/i.test(userAgent))
    return linux.find(({ format }) => format === "rpm")
  if (/Ubuntu|Debian|Linux Mint/i.test(userAgent))
    return linux.find(({ format }) => format === "deb")

  // Linux browsers rarely name their distro: an AppImage runs on any.
  return (
    linux.find(({ format }) => format === "appimage") ??
    linux.find(({ format }) => format === "deb") ??
    linux.find(({ format }) => format !== "flatpak")
  )
}
