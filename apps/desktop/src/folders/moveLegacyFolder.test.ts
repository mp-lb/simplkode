import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { moveLegacyFolder } from "./moveLegacyFolder";

let root = "";
let legacy = "";
let current = "";

const folderWith = (path: string, contents: string) => {
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, "state.txt"), contents);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "simplkode-folders-"));
  legacy = join(root, "Simplcode");
  current = join(root, "simplkode");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("moveLegacyFolder", () => {
  it("moves the old folder when only it exists, leaving a link behind", () => {
    folderWith(legacy, "old");
    const warn = vi.fn();

    expect(moveLegacyFolder({ legacy, current, warn })).toBe(current);
    expect(readFileSync(join(current, "state.txt"), "utf8")).toBe("old");
    expect(lstatSync(current).isSymbolicLink()).toBe(false);
    expect(lstatSync(legacy).isSymbolicLink()).toBe(true);
    expect(readFileSync(join(legacy, "state.txt"), "utf8")).toBe("old");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the current folder and warns when both exist", () => {
    folderWith(legacy, "old");
    folderWith(current, "new");
    const warn = vi.fn();

    expect(moveLegacyFolder({ legacy, current, warn })).toBe(current);
    expect(readFileSync(join(current, "state.txt"), "utf8")).toBe("new");
    expect(readFileSync(join(legacy, "state.txt"), "utf8")).toBe("old");
    expect(warn).toHaveBeenCalledOnce();
  });

  it("moves the old folder's entries into a current folder that holds none of its own yet", () => {
    folderWith(join(legacy, "account"), "signed in");
    folderWith(join(legacy, "Crashpad"), "old crashes");
    folderWith(join(current, "Crashpad"), "new crashes");
    const warn = vi.fn();

    expect(
      moveLegacyFolder({
        legacy,
        current,
        warn,
        ownEntries: ["account", "server"],
      }),
    ).toBe(current);

    expect(readFileSync(join(current, "account", "state.txt"), "utf8")).toBe(
      "signed in",
    );

    expect(readFileSync(join(current, "Crashpad", "state.txt"), "utf8")).toBe(
      "new crashes",
    );

    expect(existsSync(join(legacy, "account"))).toBe(false);
    expect(readFileSync(join(legacy, "Crashpad", "state.txt"), "utf8")).toBe(
      "old crashes",
    );

    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps a current folder that already holds its own entries", () => {
    folderWith(join(legacy, "account"), "old");
    folderWith(join(current, "account"), "new");
    const warn = vi.fn();

    expect(
      moveLegacyFolder({ legacy, current, warn, ownEntries: ["account"] }),
    ).toBe(current);

    expect(readFileSync(join(current, "account", "state.txt"), "utf8")).toBe(
      "new",
    );

    expect(warn).toHaveBeenCalledOnce();
  });

  it("does nothing on a later start, once the old path is the link", () => {
    folderWith(legacy, "old");
    moveLegacyFolder({ legacy, current, warn: () => {} });
    const warn = vi.fn();

    expect(moveLegacyFolder({ legacy, current, warn })).toBe(current);
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses the current folder when there's nothing to move", () => {
    expect(moveLegacyFolder({ legacy, current, warn: () => {} })).toBe(current);

    expect(existsSync(current)).toBe(false);
  });
});
