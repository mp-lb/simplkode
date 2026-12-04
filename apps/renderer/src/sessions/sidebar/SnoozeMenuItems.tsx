import { AlarmClock } from "lucide-react"
import type { MenuKit } from "./MenuKit"
import { snoozeChoices } from "./snoozeChoices"

/** The snooze choices: the quick ones, then the rest in a "More" submenu. */
export function SnoozeMenuItems({
  kit: { Item, Group, Label, Sub, SubTrigger, SubContent },
  onSnooze,
}: {
  kit: MenuKit
  onSnooze: (until: Date) => void
}) {
  return (
    <Group>
      <Label>Snooze</Label>
      {snoozeChoices.quick.map((choice) => (
        <Item
          key={choice.label}
          onClick={() => onSnooze(choice.until(new Date()))}
        >
          <AlarmClock />
          {choice.label}
        </Item>
      ))}
      <Sub>
        <SubTrigger>
          <AlarmClock />
          More
        </SubTrigger>
        <SubContent>
          {snoozeChoices.more.map((choice) => (
            <Item
              key={choice.label}
              onClick={() => onSnooze(choice.until(new Date()))}
            >
              {choice.label}
            </Item>
          ))}
        </SubContent>
      </Sub>
    </Group>
  )
}
