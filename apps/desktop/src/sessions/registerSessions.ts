import { createClaudeProvider } from "@mp-lb/simplcode-provider-claude";
import {
  createSessionInputSchema,
  sendMessageInputSchema,
  SessionManager,
} from "@mp-lb/simplcode-session";
import {
  app,
  dialog,
  ipcMain,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from "electron";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { createFileSessionStore } from "./createFileSessionStore";
import { findExecutable } from "./findExecutable";
import { isMainWindowSender } from "./isMainWindowSender";
import { sessionChannels } from "./sessionChannels";

const sessionIdSchema = z.string().min(1);

/**
 * Runs sessions in the main process and serves them to the main window.
 * Returns the manager so the app can close live sessions on quit.
 */
export const registerSessions = async (
  getWindow: () => BrowserWindow | null,
) => {
  const providers = [
    // Use the person's installed Claude Code rather than bundling a copy.
    createClaudeProvider({ executablePath: findExecutable("claude") }),
  ];

  const manager = new SessionManager({
    providers,
    store: createFileSessionStore(join(app.getPath("userData"), "sessions")),
    onChange: (change) => {
      const window = getWindow();
      if (window && !window.isDestroyed())
        window.webContents.send(sessionChannels.changed, change);
    },
    onSaveError: (error) => console.error("Failed to save session", error),
  });

  await manager.load();

  const handle = <T>(
    channel: string,
    handler: (input: unknown, event: IpcMainInvokeEvent) => T,
  ) =>
    ipcMain.handle(channel, (event, input: unknown) => {
      if (!isMainWindowSender(event, getWindow()))
        throw new Error("Unauthorized sender");
      return handler(input, event);
    });

  handle(sessionChannels.list, () => manager.list());
  handle(
    sessionChannels.get,
    (id) => manager.get(sessionIdSchema.parse(id)) ?? null,
  );

  handle(sessionChannels.create, (input) =>
    manager.create(createSessionInputSchema.parse(input)),
  );

  handle(sessionChannels.send, (input) =>
    manager.send(sendMessageInputSchema.parse(input)),
  );

  handle(sessionChannels.interrupt, (id) =>
    manager.interrupt(sessionIdSchema.parse(id)),
  );

  handle(sessionChannels.defaults, () => ({
    cwd: homedir(),
    providers: providers.map(({ id, label }) => ({ id, label })),
  }));

  handle(sessionChannels.pickFolder, async () => {
    const window = getWindow();
    const options = { properties: ["openDirectory" as const] };

    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);

    return result.canceled ? null : (result.filePaths[0] ?? null);
  });

  return manager;
};
