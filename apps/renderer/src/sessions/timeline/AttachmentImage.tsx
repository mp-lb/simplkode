import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { useAttachmentUrl } from "./useAttachmentUrl"

/** A sent image, shown as a thumbnail that opens full size. */
export function AttachmentImage({
  environmentId,
  attachmentId,
  name,
}: {
  environmentId: EnvironmentId
  attachmentId: string
  name: string
}) {
  const url = useAttachmentUrl(environmentId, attachmentId)

  if (!url)
    return <div className="size-24 animate-pulse bg-muted-foreground/20" />

  return (
    <a href={url} target="_blank" rel="noreferrer" title={name}>
      <img src={url} alt={name} className="size-24 object-cover" />
    </a>
  )
}
