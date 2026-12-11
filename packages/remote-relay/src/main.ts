// Runs the remote-control relay: `node src/main.ts [--port 4790] [--host 127.0.0.1]`.
// MAPLAB_ACCOUNTS picks which accounts sign in: production (the default)
// or development. OPENROUTER_API_KEY turns on new chats' preparation.
import { accountTokenVerifier } from "@mp-lb/maplab-accounts/server";
import { accountConfigs } from "@mp-lb/simplkode-account";
import { parseArgs } from "node:util";
import { openRouterPreparationModel } from "./preparation/openRouterPreparationModel.ts";
import { startRelay } from "./startRelay.ts";

const { values } = parseArgs({
  options: { port: { type: "string" }, host: { type: "string" } },
});

const accounts =
  process.env.MAPLAB_ACCOUNTS === "development" ? "development" : "production";

const openRouterKey = process.env.OPENROUTER_API_KEY;

const relay = await startRelay({
  verifyToken: accountTokenVerifier(accountConfigs[accounts]),
  preparation: openRouterKey
    ? openRouterPreparationModel(openRouterKey)
    : undefined,
  port: Number(values.port ?? process.env.PORT ?? 4790),
  host: values.host ?? process.env.HOST ?? "127.0.0.1",
  // One JSON line per event, which Cloud Logging reads as structured.
  log: (event) => console.log(JSON.stringify({ severity: "INFO", ...event })),
});

console.log(`Remote relay listening on ${relay.url} (${accounts} accounts)`);
const stop = () => void relay.stop().then(() => process.exit(0));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
