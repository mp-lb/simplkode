import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"
import type { RepoFieldMode } from "./repoFieldMode"

/**
 * A repo form field's label, saying when its value comes from or overrides
 * the repo's config file, with an optional action (such as overriding it)
 * beside it.
 */
export function FieldLabel({
  htmlFor,
  children,
  mode = "own",
  action,
}: {
  htmlFor?: string
  children: ReactNode
  mode?: RepoFieldMode
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      <Label htmlFor={htmlFor}>
        {children}
        {mode === "own" ? null : (
          <span className="font-normal text-muted-foreground">
            {mode === "inherited"
              ? "from config.yaml"
              : "overrides config.yaml"}
          </span>
        )}
      </Label>
      {action}
    </div>
  )
}
