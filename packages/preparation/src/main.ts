// Runs preparation locally, as `zap up` does: `node src/main.ts [--port 4791]`.
// OPENROUTER_API_KEY gives it its model; without it, calls are refused.
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { parseArgs } from "node:util";
import { preparationHandler } from "./preparationHandler.ts";

const { values } = parseArgs({
  options: { port: { type: "string" }, host: { type: "string" } },
});

const handle = preparationHandler(process.env.OPENROUTER_API_KEY);
const port = Number(values.port ?? process.env.PORT ?? 4791);
const host = values.host ?? "127.0.0.1";

createServer((incoming, outgoing) => {
  const controller = new AbortController();
  outgoing.on("close", () => controller.abort());

  const request = new Request(`http://${host}:${port}${incoming.url}`, {
    method: incoming.method,
    headers: incoming.headers as Record<string, string>,
    body:
      incoming.method === "GET" || incoming.method === "HEAD"
        ? null
        : (Readable.toWeb(incoming) as ReadableStream),
    duplex: "half",
    signal: controller.signal,
  } as RequestInit);

  void handle(request).then(async (response) => {
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
}).listen(port, host, () =>
  console.log(`Preparation listening on http://${host}:${port}`),
);
