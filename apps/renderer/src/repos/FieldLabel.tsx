import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"

/** A repo form field's label, with an optional action (such as clearing an override) beside it. */
export function FieldLabel({
  htmlFor,
  children,
  action,
}: {
  htmlFor?: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      <Label htmlFor={htmlFor}>{children}</Label>
      {action}
    </div>
  )
}
