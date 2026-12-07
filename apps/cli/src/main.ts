import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { CliError } from "./CliError.ts";
import { exportRepos } from "./commands/exportRepos.ts";
import { importRepos } from "./commands/importRepos.ts";
import { findServer } from "./findServer.ts";
import { readDataExport } from "./readDataExport.ts";
import { serverStateDir } from "./serverStateDir.ts";
import { usage } from "./usage.ts";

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
    },
  });

  const [group, command, ...rest] = positionals;

  if (values.help || group === undefined) {
    process.stdout.write(usage);
    return;
  }

  const server = () =>
    findServer(serverStateDir({ home: values.home, dev: values.dev }));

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

// `simplcode` is the command's name from before the rename, kept as an alias.
if (basename(process.argv[1] ?? "") === "simplcode")
  process.stderr.write(
    "simplcode is deprecated and will go away: use simplkode instead.\n",
  );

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
