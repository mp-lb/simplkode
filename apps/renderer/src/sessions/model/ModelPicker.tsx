import type { ModelChoice } from "@mp-lb/simplcode-sessions"
import type { ModelOption } from "./ModelOption"
import { ModelPickerPopover } from "./ModelPickerPopover"
import { modelChoiceKey } from "./modelChoiceKey"

/**
 * The agent composer's model picker: the agents' models, with a way into
 * the integration center to set up more agents (see `ModelPickerPopover`).
 */
export function ModelPicker({
  options,
  value,
  disabled = false,
  customized = false,
  onChange,
}: {
  options: ReadonlyArray<ModelOption>
  value: ModelChoice | null
  disabled?: boolean
  /** Whether the model differs from the stored default. */
  customized?: boolean
  onChange: (choice: ModelChoice) => void
}) {
  return (
    <ModelPickerPopover
      options={options}
      selectedKey={value ? modelChoiceKey(value) : null}
      fallback={value ? { providerId: value.provider, label: value.model } : null}
      disabled={disabled}
      customized={customized}
      setupLabel="Set up agents…"
      emptyLabel="No agents are ready yet."
      onChange={onChange}
    />
  )
}
