import { copyUpstreamFiles } from "./copyUpstreamFiles";
import { findPortFrontier } from "./findPortFrontier";
import { markPortedFile } from "./markPortedFile";
import { planPort } from "./planPort";
import type { PortStatus } from "./PortManifest";

const usage = `Port code from T3 Code (see docs/internals/t3-port.md).

  copy <upstream-path>... [--with-deps] [--force]
      Copy files at the pinned commit into their mapped location.
      --with-deps follows imports into mapped areas; --force re-copies
      the named files even if already ported.
  plan <upstream-entry>... [--cut=<upstream-prefix>]... [--summary]
      Show what porting the entries takes, leaves first, stopping at cut
      prefixes (features to stub instead). Lists the stubs needed.
  frontier
      List upstream files that ported code imports but isn't ported yet.
  mark <simplcode-path> <copied|modified|stub> [upstream-path]
      Record that a ported file was changed, or that a file stubs one.`;

const [command, ...args] = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const positional = args.filter((arg) => !arg.startsWith("--"));

const cuts = args
  .filter((arg) => arg.startsWith("--cut="))
  .map((arg) => arg.slice("--cut=".length));

if (command === "copy" && positional.length > 0) {
  const result = copyUpstreamFiles(positional, {
    withDependencies: flags.has("--with-deps"),
    force: flags.has("--force"),
  });

  console.log(`Copied ${result.copied.length} file(s).`);
  for (const path of result.copied) console.log(`  ${path}`);

  if (result.unmapped.length > 0) {
    console.log(`Not copied (no mapping for their area):`);
    for (const path of result.unmapped) console.log(`  ${path}`);
  }
} else if (command === "plan" && positional.length > 0) {
  const plan = planPort(positional, cuts);

  const total = (files: { lines: number }[]) =>
    files.reduce((sum, file) => sum + file.lines, 0);

  plan.layers.forEach((files, layer) => {
    const remaining = files.filter((file) => !file.ported);

    console.log(
      `Layer ${layer}: ${files.length} files, ${total(files)} lines (${remaining.length} to port)`,
    );

    if (!flags.has("--summary"))
      for (const file of files)
        console.log(
          `  ${file.ported ? "✓" : " "} ${file.source} (${file.lines})${file.mapped ? "" : "  [unmapped]"}`,
        );
  });

  const files = plan.layers.flat();

  console.log(
    `Total: ${files.length} files, ${total(files)} lines; ${files.filter((file) => file.ported).length} ported.`,
  );

  console.log(`Stubs needed (${plan.stubs.length}):`);
  for (const stub of flags.has("--summary")
    ? plan.stubs.slice(0, 25)
    : plan.stubs)
    console.log(`  ${stub.source} (imported by ${stub.importers})`);
} else if (command === "frontier") {
  const frontier = findPortFrontier();
  if (frontier.length === 0) console.log("Nothing missing.");
  for (const entry of frontier)
    console.log(
      `${entry.source}  (${entry.importers.length} importer(s)${entry.mappedTo ? "" : ", unmapped"})`,
    );
} else if (command === "mark" && positional.length >= 2) {
  const [target, status, source] = positional as [string, PortStatus, string?];
  markPortedFile(target, status, source);
  console.log(`Marked ${target} as ${status}.`);
} else {
  console.log(usage);
  process.exitCode = command === undefined ? 0 : 1;
}
