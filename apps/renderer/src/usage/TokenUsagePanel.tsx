import type { TokenUsage } from "@mp-lb/simplkode-sessions"
import { formatTokens } from "./formatTokens"

const periods = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 7 days" },
  { key: "month", label: "Last 30 days" },
] as const

/** Token usage's popover: input and output tokens over each period. */
export function TokenUsagePanel({ usage }: { usage: TokenUsage }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="font-medium">Tokens</span>
      <table className="w-full tabular-nums">
        <thead className="text-muted-foreground">
          <tr>
            <th className="pb-1 text-left font-normal" />
            <th className="pb-1 text-right font-normal">Input</th>
            <th className="pb-1 text-right font-normal">Output</th>
          </tr>
        </thead>
        <tbody>
          {periods.map(({ key, label }) => (
            <tr key={key}>
              <td className="py-0.5">{label}</td>
              <td className="py-0.5 text-right">
                {formatTokens(usage[key].inputTokens)}
              </td>
              <td className="py-0.5 text-right">
                {formatTokens(usage[key].outputTokens)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground">
        Output is what agents generated. Input is everything they read, cached
        context included.
      </p>
    </div>
  )
}
