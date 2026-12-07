import { describe, expect, it } from "vitest";
import { parseSecureMessage } from "./SecureMessage.ts";

describe("parseSecureMessage", () => {
  it("keeps a message's own fields, and the phone it names", () => {
    expect(
      parseSecureMessage({ t: "sealed", box: "abc", phone: 7, extra: 1 }),
    ).toEqual({ t: "sealed", box: "abc", phone: 7 });

    expect(parseSecureMessage({ t: "refuse", reason: "locked" })).toEqual({
      t: "refuse",
      reason: "locked",
    });
  });

  it("refuses anything else", () => {
    expect(parseSecureMessage(null)).toBeNull();
    expect(
      parseSecureMessage({ t: "open", stream: 1, path: "/app" }),
    ).toBeNull();

    expect(parseSecureMessage({ t: "sealed" })).toBeNull();
    expect(parseSecureMessage({ t: "refuse", reason: "because" })).toBeNull();
  });
});
