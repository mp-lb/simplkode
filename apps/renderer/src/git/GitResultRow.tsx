import type { GitRepoResult } from "@mp-lb/simplcode-app"
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Spinner } from "@/components/Spinner"
import { cn } from "@/lib/utils"
import { resultLabel } from "./resultLabel"

/** One repo's result, or a spinner while it runs; opens to what Git said. */
export function GitResultRow({
  value,
  slug,
  result,
}: {
  value: string
  slug: string
  result: GitRepoResult | null
}) {
  const label = result ? resultLabel(result.status) : null

  return (
    <AccordionItem value={value} disabled={!result}>
      <AccordionTrigger className="gap-2">
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium">{slug}</span>
          {result?.branch ? (
            <span className="truncate font-mono text-muted-foreground">
              {result.branch}
            </span>
          ) : null}
        </span>
        {label ? (
          <span
            className={cn(
              "shrink-0 font-normal",
              label.bad ? "text-destructive" : "text-muted-foreground"
            )}
          >
            {label.text}
          </span>
        ) : (
          <Spinner label="Running" className="size-3.5 shrink-0" />
        )}
      </AccordionTrigger>
      {result ? (
        <AccordionContent className="whitespace-pre-wrap text-muted-foreground">
          {result.message}
        </AccordionContent>
      ) : null}
    </AccordionItem>
  )
}
