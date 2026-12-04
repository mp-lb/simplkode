import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/**
 * Checkbox under a new chat's repos for whether each eligible repo gets
 * a new worktree. Greyed and dashed while checked as the organizer's
 * suggestion, until the user takes it over.
 */
export function WorktreesCheckbox({
  checked,
  suggested,
  onChange,
}: {
  checked: boolean
  suggested: boolean
  onChange: (checked: boolean) => void
}) {
  const isSuggested = suggested && checked

  return (
    <Label
      title="Work in a new worktree of each repo, on its own branch"
      className={cn(
        "mt-1 w-fit cursor-pointer text-xs",
        !checked || isSuggested
          ? "text-muted-foreground hover:text-foreground"
          : "text-foreground"
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(next) => onChange(next)}
        className={cn(
          isSuggested &&
            "data-checked:border-dashed data-checked:border-border data-checked:bg-transparent data-checked:text-muted-foreground dark:data-checked:bg-transparent"
        )}
      />
      Enable worktrees
    </Label>
  )
}
