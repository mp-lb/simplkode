import type { ModelChoice } from "@mp-lb/simplkode-sessions"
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
import { ModelSettings } from "./ModelSettings"
import {
  resolveConfiguration,
  sameConfiguration,
  summarizeSettings,
} from "./modelConfiguration"
import { cn } from "@/lib/utils"

/** Edit a model and its settings together, then apply once on dismissal. */
export function ModelPicker({
  options,
  value,
  disabled = false,
  defaultModel,
  onChange,
}: {
  options: ReadonlyArray<ModelOption>
  value: ModelChoice | null
  disabled?: boolean
  defaultModel: ModelChoice | null
  onChange: (choice: ModelChoice) => void
}) {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [pending, setPending] = useState<ModelChoice | null>(null)
  const current = resolveConfiguration(value, options)
  const standard = resolveConfiguration(defaultModel, options)
  const choice = resolveConfiguration(pending, options) ?? current
  const selectedKey = choice ? modelChoiceKey(choice) : null
  const customized = !sameConfiguration(choice, standard)

  const close = () => {
    if (pending && choice && !sameConfiguration(choice, current))
      onChange(choice)
    setActiveKey(null)
    setQuery("")
    setPending(null)
    setOpen(false)
  }

  const selected = options.find((option) => option.key === selectedKey)

  const { reasoning, details } = summarizeSettings(choice, selected?.settings)

  const stale = Object.entries(choice?.settings ?? {}).some(
    ([id, value]) =>
      !selected?.settings?.some(
        (setting) =>
          setting.id === id &&
          setting.choices.some((item) => item.value === value)
      )
  )

  const title = [
    selected?.title ?? choice?.model ?? "No model",
    ...details,
  ].join(" · ")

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

    if (option.key !== selectedKey) {
      const previous = [value, defaultModel].find(
        (model) => model && modelChoiceKey(model) === option.key
      )

      setPending(previous ?? option.choice)
    }

    setQuery("")
    setActiveKey(null)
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
        if (next) setOpen(true)
        else close()
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className={cn(
              "min-w-0 shrink gap-1.5 px-2",
              customized &&
                "border border-amber-500/50 bg-amber-500/5 text-amber-600 hover:bg-amber-500/10 dark:text-amber-500"
            )}
            aria-label={`Model: ${title}`}
            title={title}
          />
        }
      >
        <ProviderIcon
          providerId={selected?.providerId ?? value?.provider ?? null}
          className="size-4"
        />
        {reasoning && <span className="max-w-20 truncate">{reasoning}</span>}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="flex max-h-[min(30rem,var(--available-height))] w-80 max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-y-auto p-0"
      >
        <div
          role="listbox"
          aria-label="Models"
          className="min-h-16 overflow-y-auto p-0.5"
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
        {stale && selected && (
          <div className="flex items-center justify-between gap-2 border-t p-2">
            Some settings are unavailable.
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPending(selected.choice)}
            >
              Reset settings
            </Button>
          </div>
        )}
        {choice && selected?.settings?.length ? (
          <ModelSettings
            choice={choice}
            settings={selected.settings}
            onChange={setPending}
          />
        ) : null}
        <div className="flex flex-wrap items-center justify-between border-t p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="justify-start rounded-md text-muted-foreground"
            onClick={() => {
              close()
              setOpenDialog("integrations")
            }}
          >
            <Blocks />
            {options.length ? "Manage providers" : "Set up agents"}
          </Button>
          {customized &&
            standard &&
            options.some((item) => item.key === modelChoiceKey(standard)) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setPending(standard)
                  setQuery("")
                  setActiveKey(null)
                }}
              >
                Use default
              </Button>
            )}
          <Button type="button" size="sm" onClick={close}>
            Done
          </Button>
        </div>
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
