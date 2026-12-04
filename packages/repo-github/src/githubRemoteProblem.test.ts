import { describe, expect, it } from "vitest";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";

describe("githubRemoteProblem", () => {
  it.each(["acme/app", "acme-co/my.app_2"])("accepts %s", (remote) => {
    expect(githubRemoteProblem(remote)).toBeNull();
  });

  it.each([
    "acme",
    "acme/app/tree",
    "acme/app.git",
    "acme/..",
    "https://github.com/acme/app",
  ])("rejects %s", (remote) => {
    expect(githubRemoteProblem(remote)).toMatch(/owner and name/);
  });
});
