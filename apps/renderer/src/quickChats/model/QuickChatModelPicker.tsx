import type { QuickChatModelChoice } from "@mp-lb/simplcode-app"
import type { ModelOption } from "../../sessions/model/ModelOption"
import { ModelPickerPopover } from "../../sessions/model/ModelPickerPopover"
import { quickChatModelKey } from "./quickChatModelKey"

/**
 * The quick chat composer's model picker: every model the user's keys
 * offer, named with the provider it goes through, always showing the model
 * so it's clear who's being asked.
 */
export function QuickChatModelPicker({
  options,
  value,
  disabled = false,
  onChange,
}: {
  options: ReadonlyArray<ModelOption<QuickChatModelChoice>>
  value: QuickChatModelChoice | null
  disabled?: boolean
  onChange: (choice: QuickChatModelChoice) => void
}) {
  return (
    <ModelPickerPopover
      options={options}
      selectedKey={value ? quickChatModelKey(value) : null}
      fallback={value ? { providerId: value.provider, label: value.model } : null}
      disabled={disabled}
      named={value !== null}
      setupLabel="Add API keys…"
      emptyLabel="Add an API key in Integrations to start."
      onChange={onChange}
    />
  )
}
