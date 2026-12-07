import type { RemoteState } from "@mp-lb/simplcode-core"

/** The phone page's address as a QR code to scan, and as a link. */
export function RemoteQrCode({ state }: { state: RemoteState }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <img
        alt="QR code for the phone page"
        className="size-40 rounded bg-white p-1"
        src={`data:image/svg+xml;utf8,${encodeURIComponent(state.qrSvg)}`}
      />
      <a
        href={state.webUrl}
        target="_blank"
        rel="noreferrer"
        className="max-w-full truncate text-xs text-muted-foreground underline"
      >
        {state.webUrl}
      </a>
    </div>
  )
}
