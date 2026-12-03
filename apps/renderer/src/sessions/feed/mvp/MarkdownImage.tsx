import type { ComponentProps } from "react"
import { useFileUrl } from "../useFileUrl"

/** Whether an image source is a file on this machine rather than a URL. */
const isLocalPath = (src: string) =>
  (src.startsWith("/") && !src.startsWith("//")) ||
  src.startsWith("~/") ||
  src.startsWith("file://")

/**
 * An image in an agent's markdown. One given by a path on this machine (such
 * as a screenshot the agent took) loads through a URL the server signs, since
 * the page can't read local files; other sources load as they are.
 */
export function MarkdownImage({ src, alt, title }: ComponentProps<"img">) {
  if (typeof src === "string" && isLocalPath(src))
    return <LocalImage path={src} alt={alt ?? ""} />

  return <img src={src} alt={alt} title={title} />
}

function LocalImage({ path, alt }: { path: string; alt: string }) {
  const file = useFileUrl(path)

  if (file.state === "ready") return <img src={file.url} alt={alt} />

  return (
    <span className="text-xs text-muted-foreground">
      {file.state === "loading"
        ? `Loading ${alt || "image"}…`
        : `${alt || "Image"} isn't available (${path}).`}
    </span>
  )
}
