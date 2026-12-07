import type { Repo } from "@mp-lb/simplkode-app"
import { Check, LoaderCircle } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { CloneState } from "./CloneState"

/** One missing repo: a checkbox to pick it, where it goes, and how its clone went. */
export function CloneRepoRow({
  repo,
  checked,
  state,
  disabled,
  onChange,
}: {
  repo: Repo
  checked: boolean
  state: CloneState | undefined
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <li className="flex flex-col gap-1">
      <Label className="cursor-pointer items-start">
        <Checkbox
          checked={checked}
          disabled={disabled}
          onCheckedChange={(next) => onChange(next)}
        />
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2">
            {repo.emoji ? `${repo.emoji} ` : ""}
            {repo.slug}
            {state?.kind === "cloning" ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : null}
            {state?.kind === "done" ? <Check className="size-3.5" /> : null}
          </span>
          <span className="truncate text-xs font-normal text-muted-foreground">
            {repo.remote} → {repo.localPath}
          </span>
        </span>
      </Label>
      {state?.kind === "failed" ? (
        <p role="alert" className="ml-6 text-xs text-destructive">
          {state.message}
        </p>
      ) : null}
    </li>
  )
}
