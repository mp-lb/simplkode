import { describe, expect, it } from "vitest";
import { sshRemoteToUrl } from "./sshRemoteToUrl.ts";

describe("sshRemoteToUrl", () => {
  it("turns git's short SSH form into a URL", () => {
    expect(sshRemoteToUrl("git@github.com:acme/app.git")).toBe(
      "ssh://git@github.com/acme/app.git",
    );

    expect(sshRemoteToUrl("github.com:acme/app")).toBe(
      "ssh://github.com/acme/app",
    );
  });

  it("leaves URLs alone", () => {
    expect(sshRemoteToUrl("https://github.com/acme/app")).toBe(
      "https://github.com/acme/app",
    );

    expect(sshRemoteToUrl("ssh://git@github.com/acme/app.git")).toBe(
      "ssh://git@github.com/acme/app.git",
    );
  });
});
