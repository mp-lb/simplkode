import type { IntegrationSettings } from "@mp-lb/simplcode-app"
import type { LucideIcon } from "lucide-react"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"

/** Card with a switch for one of the optional integrations, which only shows or hides what it adds. */
export function ToggleIntegrationCard({
  id,
  Icon,
  title,
  description,
}: {
  id: keyof IntegrationSettings
  Icon: LucideIcon
  title: string
  description: string
}) {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const enabled = settings?.integrations[id] ?? false

  const toggle = (checked: boolean) => {
    if (!settings) return
    save({
      ...settings,
      integrations: { ...settings.integrations, [id]: checked },
    })
  }

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon className="size-4 shrink-0" aria-hidden />
          <CardTitle className="min-w-0 flex-1 truncate">{title}</CardTitle>
          <Switch
            id={`integration-${id}`}
            aria-label={`Enable ${title}`}
            checked={enabled}
            disabled={!settings}
            onCheckedChange={toggle}
          />
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  )
}
