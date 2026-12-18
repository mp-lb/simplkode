import type { Model, ModelChoice } from "@mp-lb/simplkode-sessions"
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

export function withSetting(
  choice: ModelChoice,
  id: string,
  value: string | boolean | undefined
): ModelChoice {
  const settings = { ...choice.settings }
  if (value === undefined) delete settings[id]
  else settings[id] = value
  return Object.keys(settings).length
    ? { ...choice, settings }
    : { provider: choice.provider, model: choice.model }
}

export function summarizeSettings(
  choice: ModelChoice | null,
  settings: Model["settings"]
) {
  const details: string[] = []
  let reasoning, speed

  for (const setting of settings ?? []) {
    const override = choice?.settings?.[setting.id]

    const item = setting.choices.find(
      (c) => c.value === (override ?? setting.inherited)
    )

    if (!item) continue
    details.push(
      `${setting.label}: ${item.label}${override === undefined ? " (inherited)" : ""}`
    )

    if (setting.summary === "reasoning") reasoning = item.label

    if (
      setting.summary === "speed" &&
      !["default", "standard", false].includes(item.value)
    ) {
      speed = item.value === true ? "Fast" : item.label
      details.push(
        item.description || "Faster responses use more of your allowance."
      )
    }
  }

  return { reasoning, speed, details }
}
