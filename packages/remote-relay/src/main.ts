// Runs the remote-control relay: `node src/main.ts [--port 4790] [--host 127.0.0.1]`.
import { parseArgs } from "node:util";
import { startRelay } from "./startRelay.ts";

const { values } = parseArgs({
  options: { port: { type: "string" }, host: { type: "string" } },
});

const relay = await startRelay({
  port: Number(values.port ?? process.env.PORT ?? 4790),
  host: values.host ?? process.env.HOST ?? "127.0.0.1",
});

console.log(`Remote relay listening on ${relay.url}`);
const stop = () => void relay.stop().then(() => process.exit(0));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
