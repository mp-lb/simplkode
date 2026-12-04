import type { ModelChoice } from "@mp-lb/simplcode-sessions"
import { Blocks } from "lucide-react"
import { useSetAtom } from "jotai"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { openDialogAtom } from "../../toolbar/openDialogAtom"
import type { ModelOption } from "./ModelOption"
import { ModelPickerItem } from "./ModelPickerItem"
import { ModelPickerSearch } from "./ModelPickerSearch"
import { ProviderIcon } from "./ProviderIcon"
import { filterModelOptions } from "./filterModelOptions"
import { modelChoiceKey } from "./modelChoiceKey"

/**
 * The composer's model picker (Forum's design): an icon button showing the
 * provider's logo, opening a searchable list of models, with a way into the
 * integration center to set up more agents.
 */
export function ModelPicker({
  options,
  value,
  disabled = false,
  onChange,
}: {
  options: ReadonlyArray<ModelOption>
  value: ModelChoice | null
  disabled?: boolean
  onChange: (choice: ModelChoice) => void
}) {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const selectedKey = value ? modelChoiceKey(value) : null
  const selected = options.find((option) => option.key === selectedKey)

  const visible = useMemo(
    () => filterModelOptions(options, query),
    [options, query]
  )

  const active =
    visible.find((option) => option.key === activeKey) ??
    visible.find((option) => option.key === selectedKey) ??
    visible[0]

  const pick = (option: ModelOption | undefined) => {
    if (!option) return

    onChange(option.choice)
    setOpen(false)
  }

  const move = (offset: number) => {
    if (visible.length === 0) return

    const index = active ? visible.indexOf(active) : -1

    setActiveKey(
      visible[(index + offset + visible.length) % visible.length]!.key
    )
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setQuery("")
        setActiveKey(null)
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label={`Model: ${selected?.title ?? value?.model ?? "none"}`}
            title={
              selected
                ? `${selected.title} (${selected.description})`
                : undefined
            }
          />
        }
      >
        <ProviderIcon
          providerId={selected?.providerId ?? value?.provider ?? null}
          className="size-4"
        />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="flex max-h-96 w-max max-w-[calc(100vw-2rem)] min-w-64 flex-col gap-0 overflow-hidden p-0"
      >
        <div
          role="listbox"
          aria-label="Models"
          className="min-h-0 overflow-y-auto p-0.5"
        >
          {visible.map((option) => (
            <ModelPickerItem
              key={option.key}
              option={option}
              active={option === active}
              selected={option.key === selectedKey}
              onActivate={() => setActiveKey(option.key)}
              onSelect={() => pick(option)}
            />
          ))}
          {visible.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              {options.length === 0
                ? "No agents are ready yet."
                : "No models found."}
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-start rounded-none border-t text-muted-foreground"
          onClick={() => {
            setOpen(false)
            setOpenDialog("integrations")
          }}
        >
          <Blocks />
          Set up agents…
        </Button>
        <ModelPickerSearch
          query={query}
          onQueryChange={setQuery}
          onMove={move}
          onPick={() => pick(active)}
        />
      </PopoverContent>
    </Popover>
  )
}
