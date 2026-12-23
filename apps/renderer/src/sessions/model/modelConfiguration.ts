import type { Model, ModelChoice } from "@mp-lb/simplkode-sessions"
import type { ModelOption } from "./ModelOption"
import { modelChoiceKey } from "./modelChoiceKey"

export type Setting = NonNullable<Model["settings"]>[number]

export function sameConfiguration(
  a: ModelChoice | null,
  b: ModelChoice | null
) {
  if (!a || !b) return a === b
  const entries = Object.entries(a.settings ?? {})
  return (
    modelChoiceKey(a) === modelChoiceKey(b) &&
    entries.length === Object.keys(b.settings ?? {}).length &&
    entries.every(([id, value]) => b.settings?.[id] === value)
  )
}

/** Fill older partial choices with the values shown by the provider. */
export function resolveConfiguration(
  choice: ModelChoice | null,
  options: readonly ModelOption[]
): ModelChoice | null {
  if (!choice) return null
  const option = options.find((item) => item.key === modelChoiceKey(choice))
  const settings = { ...choice.settings }

  for (const { id, inherited, choices } of option?.settings ?? []) {
    if (
      inherited !== undefined &&
      choices.some((item) => item.value === inherited)
    )
      settings[id] ??= inherited
  }

  return Object.keys(settings).length ? { ...choice, settings } : choice
}

export function summarizeSettings(
  choice: ModelChoice | null,
  settings: Model["settings"]
) {
  const details: string[] = []
  let reasoning

  for (const setting of settings ?? []) {
    const item = setting.choices.find(
      (c) => c.value === choice?.settings?.[setting.id]
    )

    if (!item) continue
    details.push(`${setting.label}: ${item.label}`)

    if (setting.summary === "reasoning") reasoning = item.label

    if (
      setting.summary === "speed" &&
      !["default", "standard", false].includes(item.value)
    ) {
      details.push(
        item.description || "Faster responses use more of your allowance."
      )
    }
  }

  return { reasoning, details }
}
