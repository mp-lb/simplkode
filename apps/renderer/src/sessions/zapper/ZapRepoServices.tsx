import type { ZapperRepoOverview } from "@mp-lb/simplcode-app"
import { Button } from "@/components/ui/button"

type ServiceAction = "up" | "down" | "restart"

/** Stack-wide and per-service controls for one repo's Zapper services. */
export function ZapRepoServices({
  overview,
  busy,
  onAction,
}: {
  overview: ZapperRepoOverview
  busy: boolean
  onAction: (action: ServiceAction, target?: string) => Promise<void>
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => void onAction("up")}
        >
          Start all
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => void onAction("down")}
        >
          Stop all
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => void onAction("restart")}
        >
          Restart all
        </Button>
      </div>
      {overview.services.length === 0 ? (
        <p className="text-muted-foreground">No services configured</p>
      ) : null}
      {overview.services.map((service) => (
        <div
          key={`${service.type}-${service.service}`}
          className="flex flex-col gap-2 border p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">{service.service}</span>
            <span
              className={
                service.status === "up"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : service.status === "pending"
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
              }
            >
              {service.status === "up"
                ? "Running"
                : service.status === "pending"
                  ? "Starting"
                  : "Stopped"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void onAction("up", service.service)}
            >
              Start
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void onAction("down", service.service)}
            >
              Stop
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void onAction("restart", service.service)}
            >
              Restart
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
