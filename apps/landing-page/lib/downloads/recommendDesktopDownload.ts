import type { DesktopDownload } from "./DesktopDownload"

/** Picks the installer that suits the visitor's OS, if there is one. */
export const recommendDesktopDownload = <
  Option extends Pick<DesktopDownload, "platform" | "format">,
>(
  options: readonly Option[],
  userAgent: string
) => {
  if (/Android|iPhone|iPad|iPod|Mobile|CrOS/i.test(userAgent)) return undefined
  if (/Windows/i.test(userAgent) && !/ARM|aarch64/i.test(userAgent))
    return options.find(({ platform }) => platform === "windows")
  if (/Macintosh|Mac OS X/i.test(userAgent))
    return options.find(({ platform }) => platform === "macos")
  if (!/Linux/i.test(userAgent) || /ARM|aarch64/i.test(userAgent))
    return undefined

  const linux = options.filter(({ platform }) => platform === "linux")
  if (/Fedora|RHEL|Red Hat|CentOS|SUSE|Rocky|AlmaLinux/i.test(userAgent))
    return linux.find(({ format }) => format === ".rpm")
  if (/Ubuntu|Debian|Linux Mint/i.test(userAgent))
    return linux.find(({ format }) => format === ".deb")

  return linux.find(({ format }) => format === ".deb") ?? linux[0]
}
