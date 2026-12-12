import type { FleetMember, FleetSource } from "./FleetSource"

const key = "simplkode-fleet-computers"

type Remembered = {
  readonly id: string
  readonly name: string
  lastSeen: number
}

const read = (): Array<Remembered> => {
  try {
    const value = JSON.parse(globalThis.localStorage?.getItem(key) ?? "[]")
    return Array.isArray(value)
      ? value.filter(
          (one): one is Remembered =>
            typeof one?.id === "string" &&
            typeof one.name === "string" &&
            typeof one.lastSeen === "number"
        )
      : []
  } catch {
    return []
  }
}

/**
 * `source`, plus the computers it listed before and doesn't now (the relay
 * forgets devices when it restarts), as offline with when they were last
 * seen, so their cached chats still show (rule 5 of the fleet).
 */
export function rememberComputers(source: FleetSource): FleetSource {
  let remembered = read()

  const save = (members: ReadonlyArray<FleetMember>) => {
    const listed = new Map(remembered.map((one) => [one.id, one]))
    let changed = false

    for (const member of members) {
      if (member.local) continue
      const known = listed.get(member.id)

      if (
        !known ||
        known.name !== member.name ||
        // An online computer's last seen is now: kept to the minute.
        Math.abs(known.lastSeen - member.lastSeen) > 60_000
      ) {
        listed.set(member.id, {
          id: member.id,
          name: member.name,
          lastSeen: member.lastSeen,
        })

        changed = true
      }
    }

    if (!changed) return
    remembered = [...listed.values()]

    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(remembered))
    } catch {
      // Only a convenience.
    }
  }

  return {
    ...source,
    computers: () => {
      const members = source.computers()
      save(members.filter((one) => one.state.status !== "connecting"))
      const listed = new Set(members.map((one) => one.id))
      return [
        ...members,
        ...remembered
          .filter((one) => !listed.has(one.id))
          .map(
            (one): FleetMember => ({
              ...one,
              local: false,
              state: { status: "offline" },
              version: null,
            })
          ),
      ]
    },
  }
}

/** Forgets the remembered computers, when signing out. */
export const forgetComputers = () => globalThis.localStorage?.removeItem(key)
