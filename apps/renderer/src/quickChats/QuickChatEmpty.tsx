import { useSetAtom } from "jotai"
import { KeyRound, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { openDialogAtom } from "../toolbar/openDialogAtom"

/**
 * What a new quick chat shows before its first question: what quick chats
 * are for, or, without any API key yet, how to add one.
 */
export function QuickChatEmpty({ hasKey }: { hasKey: boolean }) {
  const setOpenDialog = useSetAtom(openDialogAtom)

  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <MessageCircle className="size-6 text-muted-foreground" aria-hidden />
      <h2 className="text-base font-medium">Quick chat</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        {hasKey
          ? "Ask any model a quick question. No agent, no files: just an answer."
          : "Ask any model a quick question, with your own OpenAI, Anthropic or OpenRouter API key."}
      </p>
      {hasKey ? null : (
        <Button variant="outline" onClick={() => setOpenDialog("integrations")}>
          <KeyRound data-icon="inline-start" />
          Add an API key
        </Button>
      )}
    </div>
  )
}
