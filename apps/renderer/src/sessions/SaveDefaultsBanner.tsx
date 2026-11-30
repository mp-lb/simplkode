import { Button } from "@/components/ui/button"

/**
 * A quiet offer under a new chat's composer, after its model or access
 * level changed: keep the change for future chats, or for this one only.
 */
export function SaveDefaultsBanner({
  onSave,
  onDismiss,
}: {
  onSave: () => void
  onDismiss: () => void
}) {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Use these settings for all new chats?</span>
      <Button size="xs" variant="ghost" onClick={onSave}>
        Save as default
      </Button>
      <Button size="xs" variant="ghost" onClick={onDismiss}>
        Just this chat
      </Button>
    </div>
  )
}
