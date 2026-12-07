import { cn } from "@/lib/utils"

import { CardHeading } from "./CardHeading"
import { FloatingCard } from "./FloatingCard"
import { StatusBadge } from "./StatusBadge"

export function DoneCard({ className }: { className?: string }) {
  return (
    <FloatingCard className={cn("w-[274px]", className)}>
      <CardHeading>
        claude-code
        <StatusBadge tone="success">Done</StatusBadge>
      </CardHeading>
      <p className="mt-3 text-[14px] font-medium">Review open PRs</p>
      <p className="mt-2 font-mono text-[11px] text-muted-foreground">
        4 files · <span className="text-success">+212</span>{" "}
        <span className="text-destructive">-87</span> · 45m
      </p>
    </FloatingCard>
  )
}
