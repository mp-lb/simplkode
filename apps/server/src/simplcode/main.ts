// Simplcode's own entry point (not ported from T3 Code, whose CLI starts the
// server through `t3 serve`). It resolves T3's server config from a few flags
// and runs the ported server:
//
//   node apps/server/src/simplcode/main.ts [--mode desktop|web] [--port N]
//     [--host H] [--base-dir DIR] [--bootstrap-fd N]
//
// The desktop app passes --mode desktop --bootstrap-fd 3 and writes T3's
// bootstrap JSON (port, bootstrap token, …) to that file descriptor.
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NetService from "@mp-lb/simplcode-shared/Net";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import { resolveServerConfig, type CliServerFlags } from "../cli/config.ts";
import * as ServerConfig from "../config.ts";
import { runServer } from "../server.ts";

const readFlag = (name: string): Option.Option<string> => {
  const index = process.argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : process.argv[index + 1];

  return value === undefined ? Option.none() : Option.some(value);
};

const readNumberFlag = (name: string) => Option.map(readFlag(name), Number);

const flags: CliServerFlags = {
  mode: Option.map(
    readFlag("mode"),
    (mode) => mode as ServerConfig.RuntimeMode,
  ),
  port: readNumberFlag("port"),
  host: readFlag("host"),
  baseDir: readFlag("base-dir"),
  cwd: Option.none(),
  devUrl: Option.none(),
  noBrowser: Option.some(true),
  bootstrapFd: readNumberFlag("bootstrap-fd"),
  autoBootstrapProjectFromCwd: Option.some(false),
  logWebSocketEvents: Option.none(),
  tailscaleServeEnabled: Option.some(false),
  tailscaleServePort: Option.none(),
  lan: Option.some(false),
};

const program = Effect.gen(function* () {
  const config = yield* resolveServerConfig(flags, Option.none());

  return yield* runServer.pipe(
    Effect.provideService(ServerConfig.ServerConfig, config),
  );
});

// Stubbed modules are typed loosely, so the server's requirements can't be
// checked statically; a missing service fails at startup instead.
NodeRuntime.runMain(
  program.pipe(
    Effect.provide(
      Layer.mergeAll(NodeServices.layer, NodeCrypto.layer, NetService.layer),
    ),
  ) as Effect.Effect<never, unknown, never>,
);
