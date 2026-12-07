export function SystemMeter({
  label,
  percent,
}: {
  label: string
  percent: number
}) {
  return (
    <div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">{label}</span>
        <span>{percent}%</span>
      </div>
      <div className="mt-2 h-[3px] bg-secondary">
        <div
          className="h-full bg-foreground"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
