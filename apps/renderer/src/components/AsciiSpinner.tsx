import "@fontsource/ibm-plex-mono/latin-400.css"
import { cn } from "@/lib/utils"
import { useSpinnerFrame } from "./useSpinnerFrame"

const frames = ["|", "/", "-", "\\"]

/** An old-school terminal spinner; all of them tick together. */
export function AsciiSpinner({
  className,
  label,
}: {
  className?: string
  label: string
}) {
  const frame = useSpinnerFrame(frames.length)
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "inline-flex w-[1ch] justify-center font-['IBM_Plex_Mono',monospace] text-sm leading-none text-muted-foreground select-none",
        className
      )}
    >
      {frames[frame]}
    </span>
  )
}
