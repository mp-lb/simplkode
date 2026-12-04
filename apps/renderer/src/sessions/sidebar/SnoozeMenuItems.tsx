import { AlarmClock } from "lucide-react"
import type { MenuKit } from "./MenuKit"
import { formatWake } from "./formatWake"
import { moreSnoozeChoices } from "./moreSnoozeChoices"
import { snoozeChoices } from "./snoozeChoices"

/**
 * The snooze choices: the quick ones, then a "More" submenu of lengths and
 * coming mornings, each showing when it would end.
 */
export function SnoozeMenuItems({
  kit: { Item, Group, Label, Sub, SubTrigger, SubContent },
  onSnooze,
}: {
  kit: MenuKit
  onSnooze: (until: Date) => void
}) {
  const now = new Date()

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
          {moreSnoozeChoices(now).map((choice) => (
            <Item key={choice.label} onClick={() => onSnooze(choice.until)}>
              {choice.label}
              <span className="ml-auto pl-4 text-muted-foreground">
                {formatWake(choice.until.toISOString(), now)}
              </span>
            </Item>
          ))}
        </SubContent>
      </Sub>
    </Group>
  )
}
