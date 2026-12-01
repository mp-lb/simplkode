import { describe, expect, it } from "vitest";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";

describe("githubRemoteProblem", () => {
  it.each([
    "https://github.com/acme/app",
    "https://github.com/acme/app.git",
    "https://github.com/acme/app/",
    "ssh://git@github.com/acme/app.git",
    "https://www.GitHub.com/acme/app",
  ])("accepts %s", (url) => {
    expect(githubRemoteProblem(url)).toBeNull();
  });

  it("rejects another host", () => {
    expect(githubRemoteProblem("https://gitlab.com/acme/app")).toBe(
      "A GitHub repo's remote URL must be on github.com.",
    );
  });

  it("rejects other protocols", () => {
    expect(githubRemoteProblem("ftp://github.com/acme/app")).toMatch(
      /starts with/,
    );
  });

  it.each([
    "https://github.com/acme",
    "https://github.com/acme/app/tree/main",
    "https://github.com/acme/.git",
  ])("rejects %s, which doesn't name one repo", (url) => {
    expect(githubRemoteProblem(url)).toMatch(/names an owner and a repo/);
  });
});
