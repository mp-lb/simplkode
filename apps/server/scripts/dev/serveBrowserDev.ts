// simplkode dev tool (not from T3 Code).
//
// Runs the server for browser development, as Zap's `server` service:
//
//   node scripts/dev/serveBrowserDev.ts --port N --renderer-url URL
//
// The renderer signs in with VITE_SIMPLKODE_DEV_AUTH_TOKEN (in .env). Chats
// live with the dev build's, in ~/Documents/simplkode dev (or
// "simplkode dev (<instance>)" for other Zap instances).
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { appFolder } from "./appFolder.ts";

const readFlag = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (!value) throw new Error(`Missing --${name}.`);
  return value;
};

// A .env from before the rename names it VITE_SIMPLCODE_DEV_AUTH_TOKEN.
const devAuthToken =
  process.env.VITE_SIMPLKODE_DEV_AUTH_TOKEN ??
  process.env.VITE_SIMPLCODE_DEV_AUTH_TOKEN;
if (!devAuthToken)
  throw new Error(
    "VITE_SIMPLKODE_DEV_AUTH_TOKEN isn't set. Run `zap task setup` to create it in .env.",
  );

const build = { dev: true, instance: process.env.ZAPPER_INSTANCE_KEY };

const server = spawn(
  process.execPath,
  [join(import.meta.dirname, "../../src/simplkode/main.ts"), "--mode", "web"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      SIMPLKODE_PORT: readFlag("port"),
      VITE_DEV_SERVER_URL: readFlag("renderer-url"),
      SIMPLKODE_DEV_AUTH_TOKEN: devAuthToken,
      SIMPLKODE_HOME: join(
        appFolder(join(homedir(), ".config"), build),
        "server",
      ),
      SIMPLKODE_DATA_DIR: appFolder(join(homedir(), "Documents"), build),
    },
  },
);

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 1));
