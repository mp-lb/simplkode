import { useFileUrl } from "../../useFileUrl"

/** Whether an image source is a file on this machine rather than a URL. */
const isLocalPath = (src: string) =>
  (src.startsWith("/") && !src.startsWith("//")) ||
  src.startsWith("~/") ||
  src.startsWith("file://")

type ChatMarkdownImageProps = {
  src: string
  alt: string
  title?: string | undefined
  className?: string | undefined
}

/**
 * An image in the feed's markdown, or one an agent viewed. Stands in for T3's
 * asset-backed images: one given by a path on this machine loads through a URL
 * the server signs, since the page can't read local files; other sources load
 * as they are.
 */
export function ChatMarkdownImage({
  src,
  alt,
  title,
  className,
}: ChatMarkdownImageProps) {
  if (isLocalPath(src))
    return (
      <LocalImage
        path={src.startsWith("file://") ? decodeURI(src.slice(7)) : src}
        alt={alt}
        className={className}
      />
    )

  return <img src={src} alt={alt} title={title} className={className} />
}

function LocalImage({
  path,
  alt,
  className,
}: {
  path: string
  alt: string
  className?: string | undefined
}) {
  const file = useFileUrl(path)

  if (file.state === "ready")
    return <img src={file.url} alt={alt} className={className} />

  return (
    <span className="text-xs text-muted-foreground">
      {file.state === "loading"
        ? `Loading ${alt || "image"}…`
        : `${alt || "Image"} isn't available (${path}).`}
    </span>
  )
}
