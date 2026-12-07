import { describe, expect, it } from "vitest";
import { CliError } from "./CliError.ts";
import { readDataExport } from "./readDataExport.ts";

describe("readDataExport", () => {
  it("reads an export, filling in left-out optional fields", () => {
    const text = JSON.stringify({
      version: 1,
      repos: [
        {
          slug: "forum",
          localPath: "~/Work/forum",
          remote: "mp-lb/forum",
          tags: [],
        },
      ],
    });

    expect(readDataExport(text, "repos.json")).toEqual({
      version: 1,
      repos: [
        {
          slug: "forum",
          localPath: "~/Work/forum",
          remote: "mp-lb/forum",
          type: "github",
          emoji: "",
          description: "",
          tags: [],
          setupCommand: "",
          pinned: false,
        },
      ],
    });
  });

  it("names the file when it isn't JSON", () => {
    expect(() => readDataExport("nope", "repos.json")).toThrow(
      /^repos\.json isn't valid JSON/,
    );
  });

  it("says where an export breaks the schema", () => {
    const read = () =>
      readDataExport(
        JSON.stringify({
          version: 1,
          repos: [{ slug: "a b", localPath: "x", remote: null, tags: [] }],
        }),
        "repos.json",
      );

    expect(read).toThrow(CliError);
    expect(read).toThrow(
      /repos\.json isn't a Simplcode export[\s\S]*\["repos"\]\[0\]\["slug"\]/,
    );
  });

  it("rejects other versions", () => {
    expect(() =>
      readDataExport('{"version":2,"repos":[]}', "repos.json"),
    ).toThrow(/\["version"\]/);
  });
});
