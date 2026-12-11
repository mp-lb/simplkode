import { AlarmClock, Ellipsis } from "lucide-react"
import type { MenuKit } from "./MenuKit"
import { snoozeChoices } from "./snoozeChoices"

/**
 * The snooze choices: the quick ones, then "More…", which opens the snooze
 * dialog with every length and a note.
 */
export function SnoozeMenuItems({
  kit: { Item, Group, Label },
  onSnooze,
  onMore,
}: {
  kit: MenuKit
  onSnooze: (until: Date) => void
  onMore: () => void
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
      <Item onClick={onMore}>
        <Ellipsis />
        More…
      </Item>
    </Group>
  )
}
