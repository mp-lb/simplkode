import { Container } from "../Container"
import { DoneCard } from "./DoneCard"
import { NeedsYouCard } from "./NeedsYouCard"
import { PreviewWindow } from "./PreviewWindow"
import { RemoteCard } from "./RemoteCard"
import { SystemCard } from "./SystemCard"

/** A static picture of the app, with notification cards floating around it. */
export function AppPreview() {
  return (
    <section
      aria-label="The simplkode app, with agents running, done and waiting on you"
      className="relative pt-4 pb-24 sm:pb-32"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,#151515_0%,transparent_60%)]"
      />
      <Container className="relative" aria-hidden>
        <PreviewWindow />
        <NeedsYouCard className="top-[69px] left-8" />
        <DoneCard className="top-[130px] right-8" />
        <SystemCard className="top-[340px] left-[72px]" />
        <RemoteCard className="top-[400px] right-[62px]" />
      </Container>
    </section>
  )
}
