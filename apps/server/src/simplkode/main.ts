// simplkode's own entry point (not ported from T3 Code, whose CLI starts the
// server through `t3 serve`). It resolves T3's server config from a few flags
// and runs the ported server:
//
//   node apps/server/src/simplkode/main.ts [--mode desktop|web] [--port N]
//     [--base-dir DIR] [--bootstrap-fd N]
//
// It only listens on 127.0.0.1.
//
// The desktop app passes --mode desktop --bootstrap-fd 3 and writes T3's
// bootstrap JSON (port, bootstrap token, …) to that file descriptor.
import "./legacyEnv.ts";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NetService from "@mp-lb/simplkode-shared/Net";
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
  baseDir: readFlag("base-dir"),
  cwd: Option.none(),
  devUrl: Option.none(),
  noBrowser: Option.some(true),
  bootstrapFd: readNumberFlag("bootstrap-fd"),
  logWebSocketEvents: Option.none(),
};

const program = Effect.gen(function* () {
  const config = yield* resolveServerConfig(flags, Option.none());

  return yield* runServer.pipe(
    Effect.provideService(ServerConfig.ServerConfig, config),
  );
});

NodeRuntime.runMain(
  program.pipe(
    Effect.provide(
      Layer.mergeAll(NodeServices.layer, NodeCrypto.layer, NetService.layer),
    ),
  ),
);
