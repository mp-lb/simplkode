import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Back from a chat to the chat list. */
export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label="Back to chats"
      className="-ml-2 shrink-0"
      onClick={onClick}
    >
      <ArrowLeft />
    </Button>
  )
}
