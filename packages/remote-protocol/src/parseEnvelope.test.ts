import { describe, expect, it } from "vitest";
import { parseEnvelope } from "./parseEnvelope.ts";

describe("parseEnvelope", () => {
  it("reads each kind of envelope", () => {
    expect(parseEnvelope({ t: "open", stream: 1, path: "/sessions" })).toEqual({
      t: "open",
      stream: 1,
      path: "/sessions",
    });

    expect(parseEnvelope({ t: "data", stream: 2, data: "x" })).toEqual({
      t: "data",
      stream: 2,
      data: "x",
    });

    expect(parseEnvelope({ t: "close", stream: 3 })).toEqual({
      t: "close",
      stream: 3,
    });
  });

  it("keeps the phone an envelope names", () => {
    expect(parseEnvelope({ t: "close", stream: 3, phone: 7 })).toEqual({
      t: "close",
      stream: 3,
      phone: 7,
    });
  });

  it("refuses anything else", () => {
    expect(parseEnvelope(null)).toBeNull();
    expect(parseEnvelope({ type: "peer", present: true })).toBeNull();
    expect(
      parseEnvelope({ t: "open", stream: 1, path: "sessions" }),
    ).toBeNull();

    expect(parseEnvelope({ t: "data", stream: -1, data: "x" })).toBeNull();
  });
});
