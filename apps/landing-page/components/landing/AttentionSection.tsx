import { Fact } from "./Fact"
import { FactGrid } from "./FactGrid"
import { Section } from "./Section"

export function AttentionSection() {
  return (
    <Section
      id="attention"
      label="Attention"
      title="Your attention is precious."
      intro="Agents can work for hours. You shouldn't have to watch them do it. simplkode keeps track of every chat and tells you what to focus on next, so you can give the rest of your attention to something else."
    >
      <FactGrid columns={4}>
        <Fact title="Needs attention">
          One list of what&apos;s waiting on you, most urgent first: questions
          and approvals, then chats back from a snooze, then finished work you
          haven&apos;t read.
        </Fact>
        <Fact title="Quiet while they work">
          Busy agents stay out of the way. A chat only asks for you once it has
          a question or has something new for you to read.
        </Fact>
        <Fact title="Snooze">
          Not now? Snooze a chat for a couple of hours or until tomorrow
          morning. It comes back to Needs attention by itself.
        </Fact>
        <Fact title="Pin and archive">
          Pin the chats you keep coming back to. Archive finished ones, like
          email. Reply to one and it comes straight back.
        </Fact>
      </FactGrid>
    </Section>
  )
}
