import type { DesktopDownload } from "./DesktopDownload"

const releasesUrl = "https://github.com/mp-lb/releases/releases"

const releaseIndexUrl =
  "https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplcode/release.json"

const tagPattern = /^simplcode-desktop-(v\d+\.\d+\.\d+)$/

// Only these stable, allowlisted installer names are offered. ArcNet names the
// feed, tags and installers after the project slug in .arcnet/arcnet.yaml,
// which is still simplcode.
const installers = [
  {
    name: "simplcode-arm64.dmg",
    label: "macOS · Apple Silicon (.dmg)",
    format: ".dmg",
    platform: "macos",
  },
  {
    name: "simplcode-windows-x64.exe",
    label: "Windows · x86-64 (.exe)",
    format: ".exe",
    platform: "windows",
  },
  {
    name: "simplcode-linux-amd64.deb",
    label: "Linux · Debian / Ubuntu (.deb, x86-64)",
    format: ".deb",
    platform: "linux",
  },
  {
    name: "simplcode-linux-x86_64.rpm",
    label: "Linux · Fedora / RPM-based (.rpm, x86-64)",
    format: ".rpm",
    platform: "linux",
  },
] satisfies (Omit<DesktopDownload, "url"> & { name: string })[]

type ReleaseIndex = { tag: string; assets: Record<string, string> }

/** Reads the published ArcNet release index for the latest desktop release. */
export const getDesktopDownloads = async () => {
  const response = await fetch(releaseIndexUrl, {
    next: { revalidate: 300 },
  }).catch(() => null)

  const release: ReleaseIndex | null = response?.ok
    ? await response.json().catch(() => null)
    : null

  const version = release?.tag.match(tagPattern)?.[1]

  if (!release || !version)
    return { downloads: [], releaseUrl: releasesUrl, version: undefined }

  const tag = encodeURIComponent(release.tag)

  const assetUrl = (name: string) =>
    `${releasesUrl}/download/${tag}/${encodeURIComponent(name)}`

  const downloads: DesktopDownload[] = installers
    .filter(({ name }) => release.assets[name] === assetUrl(name))
    .map(({ name, ...installer }) => ({ ...installer, url: assetUrl(name) }))

  return { downloads, releaseUrl: `${releasesUrl}/tag/${tag}`, version }
}
