import { MessageCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export function QuickChatChip({ sidebar = false }: { sidebar?: boolean }) {
  const content = (
    <>
      <MessageCircle
        aria-hidden="true"
        className={sidebar ? "size-3.5! opacity-70" : undefined}
      />
      Quick chat
    </>
  )

  return sidebar ? (
    <span className="inline-flex shrink-0 items-center gap-0.5 text-teal-700 dark:text-teal-400">
      {content}
    </span>
  ) : (
    <Badge
      variant="secondary"
      className="bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-400"
    >
      {content}
    </Badge>
  )
}
