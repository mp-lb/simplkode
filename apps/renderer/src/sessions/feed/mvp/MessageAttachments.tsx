import type { Attachment } from "@mp-lb/simplcode-sessions"
import { FileText } from "lucide-react"
import { useSessionsConnection } from "../../../server/useSessionsConnection"

/** The images and files sent with a prompt. */
export function MessageAttachments({
  attachments,
}: {
  attachments: ReadonlyArray<Attachment>
}) {
  const connection = useSessionsConnection()

  const urlOf = (attachment: Attachment) =>
    connection && attachment.url
      ? new URL(attachment.url, connection.httpBaseUrl).toString()
      : null

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {attachments.map((attachment) => {
        const url = urlOf(attachment)

        if (attachment.kind === "image")
          return url ? (
            <a
              key={attachment.id}
              href={url}
              target="_blank"
              rel="noreferrer"
              title={attachment.name}
            >
              <img
                src={url}
                alt={attachment.name}
                className="size-24 object-cover"
              />
            </a>
          ) : (
            <div
              key={attachment.id}
              className="size-24 animate-pulse bg-muted-foreground/20"
            />
          )

        return (
          <span
            key={attachment.id}
            className="flex max-w-60 items-center gap-1.5 border bg-background px-2 py-1 text-xs"
          >
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate">{attachment.name}</span>
          </span>
        )
      })}
    </div>
  )
}
