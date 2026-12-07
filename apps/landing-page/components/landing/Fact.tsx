export function Fact({
  title,
  aside,
  children,
}: {
  title: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="bg-background p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-medium">{title}</h3>
        {aside}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        {children}
      </p>
    </div>
  )
}
