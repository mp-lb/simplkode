/** One record of a debug feed: a label, then its value as JSON. */
export function DebugLog({
  label,
  value,
  defaultOpen = true,
}: {
  label: string
  value: unknown
  defaultOpen?: boolean
}) {
  return (
    <details
      className="rounded-none border bg-muted/30 text-xs"
      open={defaultOpen}
    >
      <summary className="cursor-pointer px-2 py-1 font-mono text-muted-foreground select-none">
        {label}
      </summary>
      <pre className="overflow-x-auto px-2 pb-2 font-mono break-all whitespace-pre-wrap">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  )
}
