import type { Skill, SlashCommand } from "@mp-lb/simplkode-sessions"

/** One selectable entry in the composer's mention/command menu. */
export type MentionItem =
  | {
      readonly id: string
      readonly type: "skill"
      readonly skill: Skill
      /** True when shown under the `/` menu, where skills appear as `/skill:name`. */
      readonly viaSlash: boolean
    }
  | {
      readonly id: string
      readonly type: "command"
      readonly command: SlashCommand
    }
  | {
      readonly id: string
      readonly type: "file"
      readonly folder: string
      readonly folderLabel: string | null
      readonly path: string
      readonly kind: "file" | "directory"
    }
