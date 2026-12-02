import { describe, expect, it } from "vitest";
import { newPairing } from "./pairing.ts";
import { pairingKeyBytes, seal, unseal } from "./sealing.ts";

describe("sealing", () => {
  it("round-trips a message from the right sender", () => {
    const key = pairingKeyBytes(newPairing("ws://x").key);
    const sealed = seal(key, "phone", "hello");

    expect(new TextDecoder().decode(sealed)).not.toContain("hello");
    expect(unseal(key, "phone", sealed)).toBe("hello");
  });

  it("refuses a message played back as the other end's", () => {
    const key = pairingKeyBytes(newPairing("ws://x").key);

    expect(unseal(key, "bridge", seal(key, "phone", "hi"))).toBeNull();
  });

  it("refuses the wrong key or a tampered message", () => {
    const key = pairingKeyBytes(newPairing("ws://x").key);
    const other = pairingKeyBytes(newPairing("ws://x").key);
    const sealed = seal(key, "phone", "hi");

    expect(unseal(other, "phone", sealed)).toBeNull();
    sealed[sealed.length - 1] = (sealed.at(-1) ?? 0) ^ 1;
    expect(unseal(key, "phone", sealed)).toBeNull();
  });
});
