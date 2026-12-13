const SLEEP = /^\s*sleep\s+(\d+(?:\.\d+)?)([smhd]?)(?=\s|;|&|$)/

const UNIT_SECONDS: Record<string, number> = {
  "": 1,
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
}

/** How long a command that starts with a plain `sleep` sleeps for, or null for any other command. */
export function sleepSeconds(command: string): number | null {
  const match = SLEEP.exec(command)
  if (match === null) return null
  return Number(match[1]) * (UNIT_SECONDS[match[2] ?? ""] ?? 1)
}
