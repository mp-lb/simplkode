import { Hash } from "lucide-react"

/** One of a sidebar row's tags, on its labels line. */
export function RowTagLabel({ tag }: { tag: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      <Hash className="size-3.5! text-muted-foreground/60" />
      {tag}
    </span>
  )
}
