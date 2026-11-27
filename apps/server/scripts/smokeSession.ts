// Simplcode dev tool (not from T3 Code): starts the server the way the desktop
// app does, signs in with a bootstrap token, and runs one real session over
// the WebSocket RPC, printing what streams back.
//
//   node apps/server/scripts/smokeSession.ts [folder] [message]
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  AuthAccessTokenType,
  AuthEnvironmentBootstrapTokenType,
  AuthTokenExchangeGrantType,
  CommandId,
  ORCHESTRATION_V2_WS_METHODS,
  WS_METHODS,
  WsRpcGroup,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import { RpcClient, RpcSerialization } from "effect/rpc";
import * as Socket from "effect/socket/Socket";

const folder = process.argv[2] ?? process.cwd();
const message = process.argv[3] ?? "Reply with exactly: hello from simplcode";
const port = 3795;
const base = `http://127.0.0.1:${port}`;
const token = randomBytes(32).toString("hex");
const home = mkdtempSync(join(tmpdir(), "simplcode-smoke-"));

const server = spawn(
  process.execPath,
  [
    join(import.meta.dirname, "../src/simplcode/main.ts"),
    "--bootstrap-fd",
    "3",
  ],
  { stdio: ["ignore", "inherit", "inherit", "pipe"] },
);
const bootstrap = server.stdio[3] as NodeJS.WritableStream;
bootstrap.end(
  `${JSON.stringify({
    mode: "desktop",
    noBrowser: true,
    port,
    host: "127.0.0.1",
    t3Home: home,
    desktopBootstrapToken: token,
    shellEnvironmentPrepared: true,
    tailscaleServeEnabled: false,
    tailscaleServePort: 443,
  })}\n`,
);
const stop = () => server.kill("SIGTERM");
process.on("exit", stop);

const waitForServer = async () => {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch(`${base}/.well-known/t3/environment`);
      if (response.ok) return (await response.json()) as unknown;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Server never became ready");
};

const descriptor = await waitForServer();
console.log("descriptor", JSON.stringify(descriptor).slice(0, 200));

const tokenResponse = await fetch(`${base}/oauth/token`, {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: AuthTokenExchangeGrantType,
    subject_token: token,
    subject_token_type: AuthEnvironmentBootstrapTokenType,
    requested_token_type: AuthAccessTokenType,
  }),
});
const accessToken = ((await tokenResponse.json()) as { access_token?: string })
  .access_token;
if (!accessToken)
  throw new Error(`Token exchange failed: ${tokenResponse.status}`);
const ticketResponse = await fetch(`${base}/api/auth/websocket-ticket/rpc`, {
  method: "POST",
  headers: { authorization: `Bearer ${accessToken}` },
});
const { ticket } = (await ticketResponse.json()) as { ticket: string };
console.log("signed in; ticket", ticket.slice(0, 8));

const socketUrl = `ws://127.0.0.1:${port}/ws?wsTicket=${encodeURIComponent(ticket)}&orchestrationProtocol=2`;
const layerProtocol = RpcClient.layerProtocolSocket().pipe(
  Layer.provide(Socket.layerWebSocket(socketUrl)),
  Layer.provide(Socket.layerWebSocketConstructorGlobal),
  Layer.provide(RpcSerialization.layerJson),
);

const program = Effect.gen(function* () {
  const client = yield* RpcClient.make(WsRpcGroup);
  const call = client as unknown as Record<string, (input: unknown) => any>;

  const config = yield* Stream.runHead(
    call[WS_METHODS.subscribeServerConfig]!({}),
  );
  const providers = (config as any).value?.config?.providers ?? [];
  console.log(
    "providers",
    providers
      .map((provider: any) => `${provider.instanceId}:${provider.status}`)
      .join(", "),
  );

  const { projectId } = yield* call[WS_METHODS.projectsEnsureScratch]!({});
  console.log("scratch project", projectId);

  const launched = yield* call[ORCHESTRATION_V2_WS_METHODS.launchThread]!({
    commandId: CommandId.make(randomUUID()),
    projectId,
    title: "Smoke test",
    modelSelection: { instanceId: "claudeAgent", model: "claude-haiku-4-5" },
    runtimeMode: "full-access",
    interactionMode: "default",
    workspaceStrategy: { type: "existing_worktree", worktreePath: folder },
    initialMessage: { text: message, attachments: [] },
  });
  const threadId = launched.projection?.thread?.id ?? launched.threadId;
  console.log("launched thread", threadId);

  yield* call[ORCHESTRATION_V2_WS_METHODS.subscribeThread]!({ threadId }).pipe(
    Stream.tap((item: any) =>
      Effect.sync(() => {
        const type = item.kind === "event" ? item.event?.type : item.kind;
        console.log("·", type, JSON.stringify(item).slice(0, 160));
        if (
          type === "message.updated" &&
          item.event.payload.createdBy === "agent"
        )
          console.log(
            "  agent:",
            JSON.stringify(
              item.event.payload.text ??
                item.event.payload.body ??
                item.event.payload,
            ),
          );
        if (type === "run.updated")
          console.log("  run status:", item.event.payload.status);
      }),
    ),
    Stream.takeUntil(
      (item: any) =>
        item.kind === "event" &&
        item.event?.type === "run.updated" &&
        ["completed", "failed", "interrupted", "cancelled"].includes(
          item.event.payload.status,
        ),
    ),
    Stream.runDrain,
    Effect.timeout("30 seconds"),
  );
}).pipe(Effect.scoped, Effect.provide(layerProtocol));

try {
  await Effect.runPromise(program as Effect.Effect<void, unknown, never>);
  console.log("SMOKE OK");
} catch (error) {
  console.error("SMOKE FAILED", error);
  process.exitCode = 1;
} finally {
  stop();
}
