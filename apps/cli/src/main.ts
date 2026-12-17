import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { CliError } from "./CliError.ts";
import { exportRepos } from "./commands/exportRepos.ts";
import { importRepos } from "./commands/importRepos.ts";
import { login } from "./commands/login.ts";
import { logout } from "./commands/logout.ts";
import { status } from "./commands/status.ts";
import { up } from "./commands/up.ts";
import { findServer } from "./findServer.ts";
import { readDataExport } from "./readDataExport.ts";
import { serverStateDir } from "./serverStateDir.ts";
import { usage } from "./usage.ts";
import { version } from "./version.ts";

const readSource = (file: string) => {
  try {
    return readFileSync(file === "-" ? 0 : file, "utf8");
  } catch (error) {
    throw new CliError(
      `Couldn't read ${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
};

const run = async (argv: ReadonlyArray<string>) => {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      output: { type: "string", short: "o" },
      "dry-run": { type: "boolean", default: false },
      prune: { type: "boolean", default: false },
      dev: { type: "boolean", default: false },
      home: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  });

  const [group, command, ...rest] = positionals;

  if (values.version || (group === "version" && command === undefined)) {
    process.stdout.write(`${version}\n`);
    return;
  }

  if (values.help || group === undefined) {
    process.stdout.write(usage);
    return;
  }

  const stateDir = serverStateDir({ home: values.home, dev: values.dev });

  if (
    group === "backup" &&
    (command === "create" || command === "restore") &&
    rest.length === 1
  ) {
    try {
      const { backup } = await import("./commands/backup.ts");

      const result = await backup({
        action: command,
        file: rest[0]!,
        stateDir,
        home: values.home,
        dev: values.dev,
        dryRun: values["dry-run"],
      });

      process.stdout.write(
        `Backup ${result.file} ${command === "create" ? "created (unencrypted)" : values["dry-run"] ? "validated" : "restored"}. Codex transcripts: ${result.included} included, ${result.missing} unavailable. Skipped filesystem entries: ${result.skipped}. Other providers include Simplkode history only.\n`,
      );

      return;
    } catch (error) {
      throw new CliError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  const server = () => findServer(stateDir);
  const alone = command === undefined;

  if (group === "up" && alone)
    return up({ stateDir, home: values.home, dev: values.dev });
  if (group === "status" && alone) return status(server());
  if (group === "login" && alone) return login(server());
  if (group === "logout" && alone) return logout(server());

  if (group === "repos" && command === "export" && rest.length === 0)
    return exportRepos({ server: server(), output: values.output });

  if (group === "repos" && command === "import" && rest.length === 1) {
    const file = rest[0] as string;

    // Check the file before looking for the app, so mistakes show either way.
    const data = readDataExport(
      readSource(file),
      file === "-" ? "stdin" : file,
    );

    return importRepos({
      server: server(),
      data,
      dryRun: values["dry-run"],
      prune: values.prune,
    });
  }

  throw new CliError(`Unknown command: ${positionals.join(" ")}\n\n${usage}`);
};

run(process.argv.slice(2)).catch((error: unknown) => {
  const message =
    error instanceof CliError ||
    (error instanceof Error && error.name === "TypeError")
      ? error.message
      : error instanceof Error
        ? (error.stack ?? error.message)
        : String(error);

  process.stderr.write(`simplkode: ${message}\n`);
  process.exitCode = 1;
});
