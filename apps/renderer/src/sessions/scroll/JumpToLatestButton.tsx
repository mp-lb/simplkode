import { Button } from "@/components/ui/button"
import { ArrowDown } from "lucide-react"

/** Floats over a transcript scrolled away from its newest entry. */
export function JumpToLatestButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-sm"
      onClick={onClick}
    >
      <ArrowDown data-icon="inline-start" />
      Jump to latest
    </Button>
  )
}
