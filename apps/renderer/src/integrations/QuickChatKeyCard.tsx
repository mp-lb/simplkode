import type { QuickChatProvider } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { ProviderIcon } from "../sessions/model/ProviderIcon"
import { quickChatKeyPages } from "./quickChatKeyPages"

/**
 * A quick chat provider's card: whether it has a key and how many models
 * that key offers, and a field to save, replace or remove the key. Saving
 * checks the key with the provider first.
 */
export function QuickChatKeyCard({ provider }: { provider: QuickChatProvider }) {
  const connection = useSessionsConnection()
  const [editing, setEditing] = useState(false)
  const [key, setKey] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (value: string | null) => {
    if (!connection) return

    setBusy(true)
    setError(null)
    const result = await callSessions(
      connection.app.setQuickChatKey({ provider: provider.id, key: value })
    )
    setBusy(false)

    if (!result.ok) return setError(result.message)

    setKey("")
    setEditing(false)
  }

  const showField = editing || !provider.hasKey

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ProviderIcon providerId={provider.id} className="size-4 shrink-0" />
          <CardTitle className="min-w-0 flex-1 truncate">{provider.name}</CardTitle>
          <Badge variant={provider.hasKey && !provider.error ? "default" : "outline"}>
            {provider.hasKey
              ? provider.error
                ? "Not working"
                : "Ready"
              : "No key"}
          </Badge>
        </div>
        <CardDescription>
          {provider.hasKey
            ? provider.error
              ? provider.error
              : `${provider.models.length} models available.`
            : "Bring your own API key to ask its models quick questions."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {showField ? (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (key.trim() !== "") void save(key.trim())
            }}
          >
            <Input
              type="password"
              aria-label={`${provider.name} API key`}
              placeholder="API key"
              autoComplete="off"
              value={key}
              disabled={busy}
              onChange={(event) => setKey(event.target.value)}
            />
            <Button type="submit" disabled={busy || key.trim() === ""}>
              {busy ? "Checking…" : "Save"}
            </Button>
            {editing ? (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setEditing(false)
                  setKey("")
                  setError(null)
                }}
              >
                Cancel
              </Button>
            ) : null}
          </form>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Replace key
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => void save(null)}
            >
              Remove
            </Button>
          </div>
        )}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {showField ? (
          <a
            href={quickChatKeyPages[provider.id]}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-muted-foreground underline underline-offset-2"
          >
            Get a {provider.name} API key
          </a>
        ) : null}
      </CardContent>
    </Card>
  )
}
