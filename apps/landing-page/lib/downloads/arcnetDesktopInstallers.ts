import type { DesktopDownload } from "./DesktopDownload"

type Installer = Omit<DesktopDownload, "url" | "extension"> & { name: string }

// Each Linux architecture's package names: Debian's, then RPM's (which
// AppImage shares), then the label.
const linuxArches = {
  x64: ["amd64", "x86_64", "x86-64"],
  arm64: ["arm64", "aarch64", "arm64"],
} as const

const linuxInstallers = (
  slug: string,
  arch: keyof typeof linuxArches
): Installer[] => {
  const [deb, rpm, label] = linuxArches[arch]
  return [
    {
      name: `${slug}-linux-${deb}.deb`,
      label: `Linux · Debian / Ubuntu (.deb, ${label})`,
      platform: "linux",
      format: "deb",
      arch,
    },
    {
      name: `${slug}-linux-${rpm}.rpm`,
      label: `Linux · Fedora / RPM-based (.rpm, ${label})`,
      platform: "linux",
      format: "rpm",
      arch,
    },
    {
      name: `${slug}-linux-${rpm}.AppImage`,
      label: `Linux · AppImage (any distro, ${label})`,
      platform: "linux",
      format: "appimage",
      arch,
    },
  ]
}

/**
 * The installers ArcNet releases for every desktop app, by file name (Shad's
 * desktop download list). Offer only these allowlisted names from the feed.
 */
export const arcnetDesktopInstallers = (slug: string): Installer[] => [
  {
    name: `${slug}-arm64.dmg`,
    label: "macOS · Apple Silicon (.dmg)",
    platform: "macos",
    arch: "arm64",
  },
  {
    name: `${slug}-x64.dmg`,
    label: "macOS · Intel (.dmg)",
    platform: "macos",
    arch: "x64",
  },
  {
    name: `${slug}-windows-x64.exe`,
    label: "Windows · x86-64 (.exe)",
    platform: "windows",
    arch: "x64",
  },
  ...linuxInstallers(slug, "x64"),
  ...linuxInstallers(slug, "arm64"),
]
