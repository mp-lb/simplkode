import type { SkillScope } from "@mp-lb/simplkode-sessions"
import {
  FileText,
  Folder,
  FolderGit2,
  Package,
  Sparkles,
  Terminal,
  UserRound,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { CommandItem } from "@/components/ui/command"
import type { MentionItem } from "./MentionItem"

const scopeMeta: Record<
  SkillScope,
  { readonly label: string; readonly icon: typeof UserRound }
> = {
  user: { label: "User", icon: UserRound },
  project: { label: "Repo", icon: FolderGit2 },
  other: { label: "Skill", icon: Package },
}

const basenameOf = (path: string): string => {
  const slash = path.lastIndexOf("/")
  return slash >= 0 ? path.slice(slash + 1) : path
}

const dirnameOf = (path: string): string => {
  const slash = path.lastIndexOf("/")
  return slash > 0 ? path.slice(0, slash) : ""
}

/** One row in the composer's mention/command menu. */
export function MentionMenuItem({
  item,
  optionId,
  active,
  onHighlight,
  onSelect,
}: {
  readonly item: MentionItem
  readonly optionId: string
  readonly active: boolean
  readonly onHighlight: (id: string) => void
  readonly onSelect: (item: MentionItem) => void
}) {
  return (
    <CommandItem
      id={optionId}
      value={item.id}
      data-mention-item-id={item.id}
      aria-selected={active}
      onMouseMove={() => {
        if (!active) onHighlight(item.id)
      }}
      onMouseDown={(event) => {
        // Keep focus in the composer textarea when clicking a menu item.
        event.preventDefault()
      }}
      onSelect={() => onSelect(item)}
    >
      {item.type === "skill" ? (
        <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
      ) : item.type === "command" ? (
        <Terminal className="size-3.5 shrink-0 text-muted-foreground" />
      ) : item.kind === "directory" ? (
        <Folder className="size-3.5 shrink-0 text-muted-foreground" />
      ) : (
        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
      )}
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span className="max-w-[50%] shrink-0 truncate font-medium">
          {item.type === "skill" ? (
            item.viaSlash ? (
              <>
                <span className="text-muted-foreground">/skill:</span>
                {item.skill.displayName ?? item.skill.name}
              </>
            ) : (
              `$${item.skill.displayName ?? item.skill.name}`
            )
          ) : item.type === "command" ? (
            `/${item.command.name}`
          ) : (
            basenameOf(item.path)
          )}
        </span>
        {item.type === "skill" && item.skill.description ? (
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {item.skill.description}
          </span>
        ) : item.type === "command" &&
          (item.command.description ?? item.command.hint) ? (
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {item.command.description ?? item.command.hint}
          </span>
        ) : item.type === "file" && dirnameOf(item.path) ? (
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {dirnameOf(item.path)}
          </span>
        ) : null}
      </span>
      <span data-slot="command-shortcut" className="ml-auto shrink-0">
        {item.type === "skill" ? (
          <SkillScopeBadge scope={item.skill.scope} />
        ) : item.type === "file" && item.folderLabel ? (
          <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
            {item.folderLabel}
          </Badge>
        ) : null}
      </span>
    </CommandItem>
  )
}

function SkillScopeBadge({ scope }: { readonly scope: SkillScope }) {
  const { label, icon: Icon } = scopeMeta[scope]
  return (
    <Badge variant="secondary" className="h-4 gap-1 px-1.5 text-[10px]">
      <Icon className="size-2.5" />
      {label}
    </Badge>
  )
}
