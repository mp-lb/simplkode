import { Fact } from "./Fact"
import { FactGrid } from "./FactGrid"
import { RemoteSteps } from "./RemoteSteps"
import { Section } from "./Section"

export function RemoteControlSection() {
  return (
    <Section
      id="remote-control"
      label="Remote control"
      title="Steer your agents from your phone."
      intro="Answer an agent that needs you, or start a new chat, from anywhere. Your phone opens the same screens as the desktop app, in its browser."
    >
      <RemoteSteps />
      <div className="mt-px">
        <FactGrid>
          <Fact title="Completely optional">
            Remote control is off until you turn it on. The desktop app works
            fully without an account.
          </Fact>
          <Fact title="End-to-end encrypted">
            Everything between your phone and your computer is encrypted. The
            relay that connects them passes messages along and can&apos;t read
            them.
          </Fact>
          <Fact title="No network setup">
            No VPN, Tailscale or port forwarding. Both ends make outgoing
            connections, and there&apos;s nothing to install on the phone.
          </Fact>
        </FactGrid>
      </div>
    </Section>
  )
}
