import {
  type AccountConfig,
  AccountRejectedError,
  type AccountTokens,
  freshTokens,
} from "@mp-lb/simplcode-account";
import type { AccountState } from "@mp-lb/simplcode-core";
import { app, ipcMain } from "electron";
import { join } from "node:path";
import { sendToWindows } from "../sendToWindows";
import { accountChannels } from "./accountChannels";
import { signInWithBrowser } from "./signInWithBrowser";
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
  // One refresh at a time: refresh tokens rotate, so a second refresh with
  // the same one would be refused.
  let refreshing: Promise<AccountTokens> | null = null;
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
      await keep(await signInWithBrowser(config));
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

      refreshing ??= freshTokens(config, current)
        .then(async (next) => {
          if (next !== current) await keep(next);
          return next;
        })
        .catch(async (failure: unknown) => {
          if (failure instanceof AccountRejectedError) {
            await keep(null);
            changed();
          }

          throw failure;
        })
        .finally(() => {
          refreshing = null;
        });

      return (await refreshing).accessToken;
    },
  };
};
