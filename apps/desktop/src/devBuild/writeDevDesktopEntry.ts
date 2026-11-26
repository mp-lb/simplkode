import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderDevDesktopEntry } from "./renderDevDesktopEntry";

/** Writes the dev build's hidden desktop entry, if it changed. */
export const writeDevDesktopEntry = (
  identity: { name: string; appId: string },
  icon: string,
) => {
  try {
    const directory = join(app.getPath("home"), ".local/share/applications");
    const file = join(directory, `${identity.appId}.desktop`);
    const content = renderDevDesktopEntry({ ...identity, icon });
    if (existsSync(file) && readFileSync(file, "utf8") === content) return;
    mkdirSync(directory, { recursive: true });
    writeFileSync(file, content);
  } catch {
    // The entry only improves the dock icon; the dev window works without it.
  }
};
