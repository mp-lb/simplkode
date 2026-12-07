import { cn } from "@/lib/utils"

import { FloatingCard } from "./FloatingCard"
import { StatusSquare } from "./StatusSquare"

export function RemoteCard({ className }: { className?: string }) {
  return (
    <FloatingCard className={cn("w-[253px]", className)}>
      <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
        <StatusSquare />
        Remote · Phone
      </p>
      <p className="mt-2.5 text-[14px]">“Add a rollback script too.”</p>
      <p className="mt-2 font-mono text-[10px] text-muted-foreground">
        steered migrate to postgres · now
      </p>
    </FloatingCard>
  )
}
