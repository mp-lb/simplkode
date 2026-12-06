import type { ReactNode } from "react"

/** One step of the git dialog: a heading, then what it asks or shows. */
export function WorkflowSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}
