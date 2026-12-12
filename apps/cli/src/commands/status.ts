import { callApp } from "../callApp.ts";
import type { ServerAddress } from "../findServer.ts";
import { formatFleet } from "../formatFleet.ts";
import { readFleet } from "../readFleet.ts";

/** `simplkode status`: the account, this computer and the fleet. */
export const status = async (server: ServerAddress) => {
  const state = await callApp(server, readFleet);
  process.stdout.write(formatFleet(state));
};
