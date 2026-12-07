import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { formatTokens } from "./formatTokens"
import { TokenUsagePanel } from "./TokenUsagePanel"
import { useTokenUsage } from "./useTokenUsage"

/**
 * After a divider, the tokens agents generated today, opening a card with
 * input and output over today and the last 7 and 30 days on hover or click.
 */
export function TokenUsageButton() {
  const usage = useTokenUsage()
  if (!usage) return null
  const today = formatTokens(usage.today.outputTokens)

  return (
    <>
      <Separator orientation="vertical" className="mx-1 my-2" />
      <Popover>
        <PopoverTrigger
          openOnHover
          delay={300}
          render={
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Tokens generated today: ${today}`}
              className="text-muted-foreground tabular-nums [-webkit-app-region:no-drag]"
            />
          }
        >
          <Sparkles />
          {today}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64">
          <TokenUsagePanel usage={usage} />
        </PopoverContent>
      </Popover>
    </>
  )
}
