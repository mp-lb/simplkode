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

/**
 * A model picker for any kind of chat (Forum's design): usually an icon
 * button showing the provider's logo, opening a searchable list of models,
 * with a way into the integration center to set up more. While
 * `customized`, it expands to show the model's name, tinted so the change
 * is noticed rather than missed; `named` shows the name untinted.
 */
export function ModelPickerPopover<C>({
  options,
  selectedKey,
  fallback,
  disabled = false,
  customized = false,
  named = false,
  setupLabel,
  emptyLabel,
  onChange,
}: {
  options: ReadonlyArray<ModelOption<C>>
  /** The picked option's key, if any. */
  selectedKey: string | null
  /** What to show for a pick that isn't among the options (any more). */
  fallback: { readonly providerId: string; readonly label: string } | null
  disabled?: boolean
  /** Whether the model differs from the stored default. */
  customized?: boolean
  /** Always shows the model's name beside the logo, untinted. */
  named?: boolean
  /** The integration center item, such as "Set up agents…". */
  setupLabel: string
  /** What the list says when there's nothing to pick at all. */
  emptyLabel: string
  onChange: (choice: C) => void
}) {
  const setOpenDialog = useSetAtom(openDialogAtom)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const selected = options.find((option) => option.key === selectedKey)

  const visible = useMemo(
    () => filterModelOptions(options, query),
    [options, query]
  )

  const active =
    visible.find((option) => option.key === activeKey) ??
    visible.find((option) => option.key === selectedKey) ??
    visible[0]

  const pick = (option: ModelOption<C> | undefined) => {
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

  const label = selected?.title ?? fallback?.label ?? null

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
            size={customized || named ? "sm" : "icon"}
            disabled={disabled}
            className={
              customized
                ? "border border-amber-500/50 bg-amber-500/5 text-amber-600 hover:bg-amber-500/10 dark:text-amber-500"
                : undefined
            }
            aria-label={`Model: ${label ?? "none"}`}
            title={
              selected
                ? `${selected.title} (${selected.description})`
                : undefined
            }
          />
        }
      >
        <ProviderIcon
          providerId={selected?.providerId ?? fallback?.providerId ?? null}
          className="size-4"
        />
        {customized || named ? (
          <span className="max-w-48 truncate">{label}</span>
        ) : null}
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
              {options.length === 0 ? emptyLabel : "No models found."}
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
          {setupLabel}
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
