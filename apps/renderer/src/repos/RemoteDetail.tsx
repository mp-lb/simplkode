import { repoWebUrl, type Repo } from "@mp-lb/simplkode-app"
import { Globe } from "lucide-react"
import { displayRemoteUrl } from "./displayRemoteUrl"
import { RepoDetail } from "./RepoDetail"

/** A repo's remote, opening its page in the browser; nothing if it has none. */
export function RemoteDetail({ repo }: { repo: Repo }) {
  const webUrl = repoWebUrl(repo)
  if (webUrl === null) return null

  return (
    <RepoDetail
      icon={Globe}
      text={displayRemoteUrl(webUrl)}
      title="Open in browser"
      copyText={webUrl}
      copyLabel="Copy URL"
      href={webUrl}
    />
  )
}
