import { app } from "electron";

/**
 * Makes this the only copy of the app on its `userData` folder (so a dev build
 * still runs beside the installed app). Call after a dev build has set its own
 * `userData`. Another launch calls `onSecondLaunch` here instead of starting a
 * second server. Returns false, and quits, when another copy already runs.
 */
export const claimSingleInstance = (onSecondLaunch: () => void) => {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }

  app.on("second-instance", onSecondLaunch);
  return true;
};
