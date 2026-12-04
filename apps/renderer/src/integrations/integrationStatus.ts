import type { Integration } from "@mp-lb/simplcode-app"

/** How an integration stands, in a word or two, and whether that's good. */
export function integrationStatus(integration: Integration): {
  readonly text: string
  readonly good: boolean
} {
  if (integration.ready) return { text: "Ready", good: true }

  if (!integration.installed) return { text: "Not installed", good: false }

  if (integration.signedIn === false)
    return { text: "Not signed in", good: false }

  return { text: "Not ready", good: false }
}
