// Simplcode dev tool (not from T3 Code).
//
// Runs the server for browser development, as Zap's `server` service:
//
//   node scripts/dev/serveBrowserDev.ts --port N --renderer-url URL
//
// The renderer signs in with VITE_SIMPLCODE_DEV_AUTH_TOKEN (in .env). Chats
// live with the dev build's, in ~/Documents/Simplcode Dev (or
// "Simplcode Dev (<instance>)" for other Zap instances).
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const readFlag = (name: string) => {
  const index = process.argv.indexOf(`--${name}`);
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (!value) throw new Error(`Missing --${name}.`);
  return value;
};

const devAuthToken = process.env.VITE_SIMPLCODE_DEV_AUTH_TOKEN;
if (!devAuthToken)
  throw new Error(
    "VITE_SIMPLCODE_DEV_AUTH_TOKEN isn't set. Run `zap task setup` to create it in .env.",
  );

const instance = process.env.ZAPPER_INSTANCE_KEY;
const appName =
  instance && instance !== "default" ? `Simplcode Dev (${instance})` : "Simplcode Dev";

const server = spawn(
  process.execPath,
  [join(import.meta.dirname, "../../src/simplcode/main.ts"), "--mode", "web"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      SIMPLCODE_PORT: readFlag("port"),
      VITE_DEV_SERVER_URL: readFlag("renderer-url"),
      SIMPLCODE_DEV_AUTH_TOKEN: devAuthToken,
      SIMPLCODE_HOME: join(homedir(), ".config", appName, "server"),
      SIMPLCODE_DATA_DIR: join(homedir(), "Documents", appName),
    },
  },
);

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 1));
