import { copyReadyTests } from "./copyReadyTests";
import { copyUpstreamFiles } from "./copyUpstreamFiles";
import { findPortedDependencies } from "./findPortedDependencies";
import { findPortFrontier } from "./findPortFrontier";
import { markPortedFile } from "./markPortedFile";
import { planPort } from "./planPort";
import type { PortStatus } from "./PortManifest";
import { stubCuts } from "./stubCuts";

const usage = `Port code from T3 Code (see docs/internals/t3-port.md).

  copy <upstream-path>... [--with-deps] [--force]
      Copy files at the pinned commit into their mapped location.
      --with-deps follows imports into mapped areas; --force re-copies
      the named files even if already ported.
  plan <upstream-entry>... [--cut=<upstream-prefix>]... [--summary]
       [--copy-through=<layer>]
      Show what porting the entries takes, leaves first, stopping at cut
      prefixes (features to stub instead). Lists the stubs needed.
      --copy-through copies every mapped, unported file up to that layer.
  tests [simplcode-path-prefix...] [--verbose]
      Copy upstream tests for ported files whose imports are all available,
      only under the given paths when any are passed.
      --verbose lists the tests still waiting and what they need.
  deps
      List npm packages that ported files import, with T3's versions.
  stub-cuts
      Generate a placeholder stub for every cut module ported code imports
      and that has no local file, exporting just the names it uses.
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

  if (result.cut.length > 0) {
    console.log(`Not copied (cut; stub or port explicitly):`);
    for (const path of result.cut) console.log(`  ${path}`);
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

  const copyThrough = args.find((arg) => arg.startsWith("--copy-through="));

  if (copyThrough) {
    const through = Number(copyThrough.slice("--copy-through=".length));
    const wanted = plan.layers.slice(0, through + 1).flat();
    const unmapped = wanted.filter((file) => !file.mapped);

    const result = copyUpstreamFiles(
      wanted
        .filter((file) => file.mapped && !file.ported)
        .map((file) => file.source),
    );

    console.log(
      `Copied ${result.copied.length} file(s) through layer ${through}.`,
    );

    if (unmapped.length > 0)
      console.log(
        `Skipped ${unmapped.length} unmapped file(s), e.g. ${unmapped[0]!.source}`,
      );
  }

  console.log(`Stubs needed (${plan.stubs.length}):`);
  for (const stub of flags.has("--summary")
    ? plan.stubs.slice(0, 25)
    : plan.stubs)
    console.log(`  ${stub.source} (imported by ${stub.importers})`);
} else if (command === "tests") {
  const result = copyReadyTests(positional);

  console.log(`Copied ${result.copied.length} test file(s).`);
  for (const path of result.copied) console.log(`  ${path}`);
  console.log(
    `${result.waiting.length} test file(s) still waiting on imports.`,
  );

  if (flags.has("--verbose"))
    for (const entry of result.waiting)
      console.log(`  ${entry.test}: ${entry.missing.join(", ")}`);
} else if (command === "deps") {
  for (const group of findPortedDependencies()) {
    console.log(group.upstream);
    for (const dependency of group.dependencies)
      console.log(
        `  ${dependency.name} ${dependency.version ?? "(not declared upstream)"}`,
      );
  }
} else if (command === "stub-cuts") {
  const result = stubCuts();

  console.log(`Generated ${result.written.length} stub(s).`);
  for (const path of result.written) console.log(`  ${path}`);

  if (result.unmapped.length > 0) {
    console.log(`Not stubbed (no mapping for their area):`);
    for (const path of result.unmapped) console.log(`  ${path}`);
  }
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
