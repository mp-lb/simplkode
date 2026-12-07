import { describe, expect, it } from "vitest";
import { userFromIdToken } from "./userFromIdToken.ts";

const token = (claims: object) =>
  `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;

describe("userFromIdToken", () => {
  it("reads who signed in", () => {
    expect(
      userFromIdToken(token({ sub: "user_1", email: "a@b.c", name: "Ada" })),
    ).toEqual({ id: "user_1", email: "a@b.c", name: "Ada" });
  });

  it("falls back to the username for a name", () => {
    expect(
      userFromIdToken(token({ sub: "user_1", preferred_username: "ada" })),
    ).toEqual({ id: "user_1", email: null, name: "ada" });
  });
});
