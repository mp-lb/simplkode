import { callApp } from "../callApp.ts";
import type { ServerAddress } from "../findServer.ts";

/** `simplkode logout`: signs the running computer out, leaving the fleet. */
export const logout = async (server: ServerAddress) => {
  await callApp(server, (app) => app.signOut());
  process.stderr.write("Signed out: this computer has left the fleet.\n");
};
