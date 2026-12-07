import { Fact } from "./Fact"
import { FactGrid } from "./FactGrid"
import { Section } from "./Section"
import { Tag } from "./Tag"

export function ProvidersSection() {
  return (
    <Section
      id="providers"
      label="Providers"
      title="The agents you already use, side by side."
      intro="simplkode runs each agent through its own harness on your computer, signed in with your own account or API key. Start chats with any of them and watch them all in one place."
    >
      <FactGrid columns={4}>
        <Fact title="Claude Code" aside={<Tag>Agent</Tag>}>
          Anthropic&apos;s coding agent, with steering, subagents and approvals.
          The most tested provider.
        </Fact>
        <Fact title="OpenCode" aside={<Tag>Agent · Early</Tag>}>
          The open source coding agent, on OpenCode 1 or 2. Support is new and
          still being tested.
        </Fact>
        <Fact title="Antigravity" aside={<Tag>Agent · Early</Tag>}>
          Google&apos;s agent, connected over the Agent Client Protocol. Support
          is new and still being tested.
        </Fact>
        <Fact title="Quick chats" aside={<Tag>Chat</Tag>}>
          Plain conversations with a model through OpenAI, Anthropic or
          OpenRouter. No tools or folders, just answers.
        </Fact>
      </FactGrid>
    </Section>
  )
}
