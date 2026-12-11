import {
  type AccountConfig,
  AccountRejectedError,
  type AccountTokens,
  createTokenRefresher,
} from "@mp-lb/maplab-accounts";
import { signInWithLoopback } from "@mp-lb/maplab-accounts/node";
import type { AccountState } from "@mp-lb/simplkode-core";
import { app, ipcMain, shell } from "electron";
import { join } from "node:path";
import { sendToWindows } from "../sendToWindows";
import { accountChannels } from "./accountChannels";
import { tokenStore } from "./tokenStore";

/**
 * The MAP Lab account inside the desktop app: signing in (in the browser)
 * and out, keeping the tokens (account/account.json, encrypted), and
 * handing the rest of the app a fresh access token. If the issuer refuses
 * a refresh, it signs out.
 */
export const registerAccount = async (config: AccountConfig) => {
  const store = tokenStore(
    join(app.getPath("userData"), "account", "account.json"),
  );

  let tokens = await store.read();
  let signingIn = false;
  let error: string | null = null;
  const refresh = createTokenRefresher(config);
  const listeners = new Set<() => void>();

  const state = (): AccountState => ({
    user: tokens?.user ?? null,
    signingIn,
    error,
  });

  const changed = () => {
    sendToWindows(accountChannels.state, state());
    for (const listener of listeners) listener();
  };

  const keep = async (next: AccountTokens | null) => {
    tokens = next;
    await store.write(next);
  };

  ipcMain.handle(accountChannels.getState, () => state());

  ipcMain.handle(accountChannels.signIn, async () => {
    if (signingIn) return;
    signingIn = true;
    error = null;
    changed();

    try {
      await keep(
        await signInWithLoopback({
          config,
          appName: "simplkode",
          openUrl: (url) => shell.openExternal(url),
        }),
      );
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure);
    }

    signingIn = false;
    changed();
  });

  ipcMain.handle(accountChannels.signOut, async () => {
    await keep(null);
    changed();
  });

  return {
    signedIn: () => tokens !== null,
    onChange: (listener: () => void) => {
      listeners.add(listener);
    },
    /** A current access token; fails while signed out or offline. */
    accessToken: async (): Promise<string> => {
      if (!tokens) throw new Error("Not signed in");

      const current = tokens;

      try {
        const next = await refresh(current);
        if (next !== current) await keep(next);
        return next.accessToken;
      } catch (failure) {
        if (failure instanceof AccountRejectedError && tokens) {
          await keep(null);
          changed();
        }

        throw failure;
      }
    },
  };
};
