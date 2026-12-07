import { cn } from "@/lib/utils"

import { FloatingCard } from "./FloatingCard"
import { SystemMeter } from "./SystemMeter"

export function SystemCard({ className }: { className?: string }) {
  return (
    <FloatingCard className={cn("w-[233px] font-mono text-[11px]", className)}>
      <p className="tracking-[0.14em] text-muted-foreground uppercase">
        System
      </p>
      <div className="mt-3 flex flex-col gap-3.5">
        <SystemMeter label="CPU" percent={14} />
        <SystemMeter label="MEM" percent={52} />
      </div>
    </FloatingCard>
  )
}
