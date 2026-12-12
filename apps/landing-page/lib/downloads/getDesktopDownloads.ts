import { arcnetDesktopInstallers } from "./arcnetDesktopInstallers"
import type { DesktopDownload } from "./DesktopDownload"

const releasesUrl = "https://github.com/mp-lb/releases/releases"

const releaseIndexUrl =
  "https://raw.githubusercontent.com/mp-lb/releases/main/feeds/simplkode/release.json"

const tagPattern = /^simplkode-desktop-(v\d+\.\d+\.\d+)$/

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

  // Only ArcNet's stable, allowlisted installer names are offered.
  const downloads: DesktopDownload[] = arcnetDesktopInstallers("simplkode")
    .filter(({ name }) => release.assets[name] === assetUrl(name))
    .map(({ name, ...installer }) => ({
      ...installer,
      extension: name.slice(name.lastIndexOf(".")),
      url: assetUrl(name),
    }))

  return { downloads, releaseUrl: `${releasesUrl}/tag/${tag}`, version }
}
