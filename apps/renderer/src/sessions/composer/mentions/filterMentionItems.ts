import type { FileMatch } from "@mp-lb/simplkode-app"
import type { Skill, SlashCommand } from "@mp-lb/simplkode-sessions"
import type { MentionFolder } from "./MentionFolder"
import type { MentionItem } from "./MentionItem"
import type { MentionTrigger } from "./MentionTrigger"
import { scoreMentionQuery } from "./scoreMentionQuery"

const scoreSkill = (skill: Skill, query: string): number | null => {
  const nameScore = scoreMentionQuery(skill.name, query)

  const displayScore = skill.displayName
    ? scoreMentionQuery(skill.displayName, query)
    : null

  const descScore = skill.description
    ? scoreMentionQuery(skill.description, query)
    : null

  const bestName =
    nameScore !== null && displayScore !== null
      ? Math.max(nameScore, displayScore)
      : (nameScore ?? displayScore)

  if (bestName !== null) return bestName + 100
  if (descScore !== null) return descScore
  return null
}

const scoreCommand = (command: SlashCommand, query: string): number | null => {
  const nameScore = scoreMentionQuery(command.name, query)

  const descScore = command.description
    ? scoreMentionQuery(command.description, query)
    : null

  if (nameScore !== null) return nameScore + 100
  if (descScore !== null) return descScore
  return null
}

/**
 * Builds and ranks the suggestion items for an active `$`, `/`, or `@` trigger.
 * Under `/`, provider slash commands appear only at the start of the message
 * while skills remain searchable anywhere (matching T3 Code).
 */
export const filterMentionItems = (input: {
  readonly trigger: MentionTrigger | null
  readonly skills: ReadonlyArray<Skill>
  readonly slashCommands: ReadonlyArray<SlashCommand>
  readonly files: ReadonlyArray<FileMatch>
  readonly folders: ReadonlyArray<MentionFolder>
}): MentionItem[] => {
  const { trigger, skills, slashCommands, files, folders } = input
  if (!trigger) return []

  if (trigger.kind === "skill") {
    return skills
      .flatMap((skill) => {
        const score = scoreSkill(skill, trigger.query)
        return score === null
          ? []
          : [
              {
                score,
                item: {
                  id: `skill:${skill.name}`,
                  type: "skill" as const,
                  skill,
                  viaSlash: false,
                },
              },
            ]
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.item.skill.name.localeCompare(b.item.skill.name)
      )
      .map((entry) => entry.item)
  }

  if (trigger.kind === "command") {
    const query = trigger.query.trim().toLowerCase()
    const skillNames = new Set(skills.map((skill) => skill.name.toLowerCase()))
    const atStart = trigger.rangeStart === 0

    const commandEntries = atStart
      ? slashCommands
          .filter((command) => !skillNames.has(command.name.toLowerCase()))
          .flatMap((command) => {
            const score = scoreCommand(command, query)
            return score === null
              ? []
              : [
                  {
                    group: 0,
                    score,
                    tie: command.name,
                    item: {
                      id: `command:${command.name}`,
                      type: "command" as const,
                      command,
                    },
                  },
                ]
          })
      : []

    const skillQuery = query.startsWith("skill:")
      ? query.slice("skill:".length)
      : query === "skill"
        ? ""
        : query

    const skillEntries = skills.flatMap((skill) => {
      const score = scoreSkill(skill, skillQuery)

      if (score !== null) {
        return [
          {
            group: 1,
            score,
            tie: skill.name,
            item: {
              id: `skill:${skill.name}`,
              type: "skill" as const,
              skill,
              viaSlash: true,
            },
          },
        ]
      }

      if ("skill".startsWith(query) && query.length > 0) {
        return [
          {
            group: 1,
            score: 1,
            tie: skill.name,
            item: {
              id: `skill:${skill.name}`,
              type: "skill" as const,
              skill,
              viaSlash: true,
            },
          },
        ]
      }

      return []
    })

    return [...commandEntries, ...skillEntries]
      .sort(
        (a, b) =>
          (query === "" ? a.group - b.group : 0) ||
          b.score - a.score ||
          a.group - b.group ||
          a.tie.localeCompare(b.tie)
      )
      .map((entry) => entry.item)
  }

  const labelByFolder = new Map(
    folders.map((folder) => [folder.path, folder.label] as const)
  )

  const multiFolder = folders.length > 1

  return files.map((file) => ({
    id: `file:${file.folder}:${file.kind}:${file.path}`,
    type: "file",
    folder: file.folder,
    folderLabel: multiFolder ? (labelByFolder.get(file.folder) ?? null) : null,
    path: file.path,
    kind: file.kind,
  }))
}
