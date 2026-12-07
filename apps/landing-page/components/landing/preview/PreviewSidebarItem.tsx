import { cn } from "@/lib/utils"

export function PreviewSidebarItem({
  title,
  meta,
  active = false,
}: {
  title: string
  meta: React.ReactNode
  active?: boolean
}) {
  return (
    <div
      className={cn(
        "border-l-2 border-transparent px-3.5 py-2.5",
        active && "border-primary bg-muted"
      )}
    >
      <div className="truncate text-[13px] text-foreground">{title}</div>
      <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
        {meta}
      </div>
    </div>
  )
}
