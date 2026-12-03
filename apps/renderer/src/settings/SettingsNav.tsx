import { cn } from "cn"
import type { SettingsSectionId, settingsSections } from "./settingsSections"

/** The settings dialog's sidebar of sections. */
export function SettingsNav({
  sections,
  value,
  onChange,
}: {
  sections: ReadonlyArray<(typeof settingsSections)[number]>
  value: SettingsSectionId
  onChange: (section: SettingsSectionId) => void
}) {
  return (
    <nav className="flex w-44 shrink-0 flex-col gap-0.5 border-r bg-sidebar p-2">
      {sections.map((section) => (
        <button
          key={section.id}
          type="button"
          aria-current={value === section.id ? "page" : undefined}
          onClick={() => onChange(section.id)}
          className={cn(
            "flex h-8 items-center gap-2 px-2 text-left text-xs text-sidebar-foreground/80 outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-1 focus-visible:ring-ring [&_svg]:size-4",
            value === section.id &&
              "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          )}
        >
          <section.icon />
          {section.label}
        </button>
      ))}
    </nav>
  )
}
