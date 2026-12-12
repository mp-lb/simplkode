import { app } from "electron";

/** True when the system has an app registered for the link's scheme. */
export const hasProtocolHandler = (url: string): boolean =>
  app.getApplicationNameForProtocol(url) !== "";
