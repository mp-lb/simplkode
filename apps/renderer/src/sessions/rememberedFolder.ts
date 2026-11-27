const key = "simplcode:last-folder"

/** The folder last used for a new session, kept per machine for convenience. */
export const rememberedFolder = {
  read: (): string | null => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  write: (folder: string) => {
    try {
      localStorage.setItem(key, folder)
    } catch {
      // Storage unavailable; not worth interrupting anyone over.
    }
  },
}
