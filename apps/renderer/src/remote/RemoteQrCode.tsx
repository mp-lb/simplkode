import QRCode from "qrcode"
import { useEffect, useState } from "react"

/** The phone page's address as a QR code to scan, and as a link. */
export function RemoteQrCode({ url }: { url: string }) {
  const [svg, setSvg] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void QRCode.toString(url, { type: "svg", margin: 1 }).then((next) => {
      if (live) setSvg(next)
    })

    return () => {
      live = false
    }
  }, [url])

  return (
    <div className="flex flex-col items-center gap-2">
      {svg ? (
        <img
          alt="QR code for the phone page"
          className="size-40 rounded bg-white p-1"
          src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
        />
      ) : (
        <div className="size-40" />
      )}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="max-w-full truncate text-xs text-muted-foreground underline"
      >
        {url}
      </a>
    </div>
  )
}
