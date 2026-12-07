import { cn } from "@/lib/utils"

export function StatusBadge({
  tone,
  children,
}: {
  tone: "warning" | "success"
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "border px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase",
        tone === "warning"
          ? "border-warning text-warning"
          : "border-success text-success"
      )}
    >
      {children}
    </span>
  )
}
