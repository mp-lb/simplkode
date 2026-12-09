import { Button } from "@/components/ui/button"

/**
 * A quiet offer under a new chat's composer, while its model or access
 * level differs from the stored default: save it as the default, or
 * ignore this and it stays just for this chat.
 */
export function SaveDefaultsBanner({ onSave }: { onSave: () => void }) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Use these settings for all new chats?</span>
      <Button
        size="xs"
        variant="ghost"
        className="font-normal"
        onClick={onSave}
      >
        Save as default
      </Button>
    </div>
  )
}
