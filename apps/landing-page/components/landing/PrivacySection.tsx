import { Fact } from "./Fact"
import { FactGrid } from "./FactGrid"
import { Section } from "./Section"

export function PrivacySection() {
  return (
    <Section
      id="privacy"
      label="Privacy"
      title="Your chats stay on your computer."
      intro="There is no simplkode cloud for your chats. The agents talk to their own providers, as they would in your terminal, and everything simplkode keeps stays on your disk."
    >
      <FactGrid>
        <Fact title="Stored locally">
          Chats live in a folder in your Documents, one folder per chat, next to
          a local database. Nothing is synced to a server.
        </Fact>
        <Fact title="One optional account">
          The only sign-in is the MAP Lab account for remote kontrol. Without
          it, simplkode never asks who you are.
        </Fact>
        <Fact title="What the relay sees">
          With remote kontrol on, the relay knows which devices are connected,
          when, and roughly how much they send. Never what they say.
        </Fact>
      </FactGrid>
    </Section>
  )
}
