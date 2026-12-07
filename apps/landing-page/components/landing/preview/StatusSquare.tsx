import { cn } from "@/lib/utils"

export function StatusSquare({ className }: { className?: string }) {
  return <span className={cn("inline-block size-1.5 bg-success", className)} />
}
