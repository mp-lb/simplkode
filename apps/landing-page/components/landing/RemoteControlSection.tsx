import { Fact } from "./Fact"
import { FactGrid } from "./FactGrid"
import { RemoteSteps } from "./RemoteSteps"
import { Section } from "./Section"

export function RemoteControlSection() {
  return (
    <Section
      id="remote-kontrol"
      label="Remote kontrol"
      title="Steer your agents from your phone."
      intro="Answer an agent that needs you, or start a new chat, from anywhere. Your phone opens the same screens as the desktop app, in its browser."
    >
      <RemoteSteps />
      <FactGrid className="border-t-0">
        <Fact title="Completely optional">
          Remote kontrol is off until you sign in. The desktop app works fully
          without an account.
        </Fact>
        <Fact title="End-to-end encrypted">
          Everything between your phone and your computers is encrypted. The
          relay that connects them passes messages along and can&apos;t read
          them. Every computer tells you when a new device signs in.
        </Fact>
        <Fact title="No network setup">
          No VPN, Tailscale or port forwarding. Both ends make outgoing
          connections, and there&apos;s nothing to install on the phone.
        </Fact>
      </FactGrid>
    </Section>
  )
}
