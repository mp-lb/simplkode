import { Zap } from "lucide-react"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"

/** Card for enabling or disabling the optional Zapper integration. */
export function ZapperIntegrationCard() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const enabled = settings?.integrations?.zapper ?? false

  const toggle = (checked: boolean) => {
    if (!settings) return
    save({
      ...settings,
      integrations: {
        ...settings.integrations,
        zapper: checked,
      },
    })
  }

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Zap className="size-4 shrink-0" aria-hidden />
          <CardTitle className="min-w-0 flex-1 truncate">Zapper</CardTitle>
          <Switch
            id="integration-zapper"
            aria-label="Enable Zapper"
            checked={enabled}
            disabled={!settings}
            onCheckedChange={toggle}
          />
        </div>
        <CardDescription>
          Manage Zapper services, links, and tasks in chats whose repos have a
          zap.yaml.
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
