import { describe, expect, it } from "vitest";
import { githubRemoteFromUrl } from "./githubRemoteFromUrl.ts";

describe("githubRemoteFromUrl", () => {
  it.each([
    "https://github.com/acme/app",
    "https://github.com/acme/app.git",
    "https://github.com/acme/app/",
    "ssh://git@github.com/acme/app.git",
    "https://www.GitHub.com/acme/app",
  ])("reads acme/app from %s", (url) => {
    expect(githubRemoteFromUrl(url)).toEqual({ remote: "acme/app" });
  });

  it("rejects another host", () => {
    expect(githubRemoteFromUrl("https://gitlab.com/acme/app")).toEqual({
      problem: "A GitHub repo's remote URL must be on github.com.",
    });
  });

  it("rejects other protocols", () => {
    expect(githubRemoteFromUrl("ftp://github.com/acme/app")).toEqual({
      problem: expect.stringMatching(/starts with/),
    });
  });

  it.each([
    "https://github.com/acme",
    "https://github.com/acme/app/tree/main",
    "https://github.com/acme/.git",
  ])("rejects %s, which doesn't name one repo", (url) => {
    expect(githubRemoteFromUrl(url)).toEqual({
      problem: expect.stringMatching(/names an owner and a repo/),
    });
  });
});
