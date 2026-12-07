import type { ReactNode } from "react"
import { cn } from "cn"
import { useChatWidthClass } from "./useChatWidthClass"

/** What sits under a chat's messages, such as its composer, at the chat's width. */
export function ChatFooter({ children }: { children: ReactNode }) {
  const maxWidth = useChatWidthClass()

  return (
    <div
      className={cn("mx-auto flex w-full flex-col gap-2 p-4 pt-0", maxWidth)}
    >
      {children}
    </div>
  )
}
