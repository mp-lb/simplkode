import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { PortManifest } from "./PortManifest";

const repoRoot = join(import.meta.dirname, "../../..");
const manifestPath = join(repoRoot, "t3-port.json");

export const manifestFile = {
  repoRoot,
  read: (): PortManifest =>
    JSON.parse(readFileSync(manifestPath, "utf8")) as PortManifest,
  write: (manifest: PortManifest) => {
    const files = Object.fromEntries(
      Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)),
    );

    writeFileSync(
      manifestPath,
      `${JSON.stringify({ ...manifest, files }, null, 2)}\n`,
    );
  },
  checkoutPath: (manifest: PortManifest) =>
    manifest.upstream.checkout.replace(/^~/, homedir()),
};
