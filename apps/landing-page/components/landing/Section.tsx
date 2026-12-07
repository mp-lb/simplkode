import { Container } from "./Container"

/** A titled page section with a mono label above its heading. */
export function Section({
  id,
  label,
  title,
  intro,
  children,
}: {
  id: string
  label: string
  title: string
  intro: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-4 border-t border-border">
      <Container className="py-20 sm:py-28">
        <p className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          {label}
        </p>
        <h2 className="mt-4 max-w-3xl text-[clamp(2rem,5vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em]">
          {title}
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          {intro}
        </p>
        <div className="mt-12">{children}</div>
      </Container>
    </section>
  )
}
