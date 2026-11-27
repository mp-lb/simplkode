import { sessionSchema, type SessionStore } from "@mp-lb/simplcode-session";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Keeps one JSON file per session. Writes for a session are serialized and
 * atomic, so a crash never leaves a half-written file.
 */
export const createFileSessionStore = (directory: string): SessionStore => {
  const pending = new Map<string, Promise<void>>();

  const write = async (id: string, contents: string) => {
    await mkdir(directory, { recursive: true });
    const file = join(directory, `${id}.json`);
    await writeFile(`${file}.tmp`, contents);
    await rename(`${file}.tmp`, file);
  };

  return {
    loadAll: async () => {
      const names = await readdir(directory).catch(() => []);

      const sessions = await Promise.all(
        names
          .filter((name) => name.endsWith(".json"))
          .map(async (name) => {
            const raw = await readFile(join(directory, name), "utf8");
            const parsed = sessionSchema.safeParse(JSON.parse(raw));
            return parsed.success ? parsed.data : undefined;
          }),
      );

      return sessions.filter((session) => session !== undefined);
    },
    save: (session) => {
      const contents = JSON.stringify(session, null, 2);

      const next = (pending.get(session.id) ?? Promise.resolve())
        .catch(() => {})
        .then(() => write(session.id, contents));

      pending.set(session.id, next);
      return next;
    },
  };
};
