import { describe, expect, it } from "vitest";
import {
  channelOf,
  isChannel,
  newPairing,
  pairingLink,
  readPairingLink,
} from "./pairing.ts";

describe("pairing links", () => {
  it("carries the relay and key in the fragment, and reads them back", () => {
    const pairing = newPairing("ws://127.0.0.1:4790");
    const link = pairingLink("http://localhost:5173/", pairing);

    expect(new URL(link).search).toBe("");
    expect(readPairingLink(link)).toEqual(pairing);
    expect(readPairingLink(new URL(link).hash)).toEqual(pairing);
  });

  it("rejects links without a usable key", () => {
    expect(readPairingLink("http://localhost/#r=ws://x&k=short")).toBeNull();
    expect(readPairingLink("http://localhost/")).toBeNull();
  });

  it("derives a stable channel that isn't the key", () => {
    const pairing = newPairing("ws://127.0.0.1:4790");
    const channel = channelOf(pairing);

    expect(isChannel(channel)).toBe(true);
    expect(channelOf(pairing)).toBe(channel);
    expect(pairing.key).not.toContain(channel);
  });
});
