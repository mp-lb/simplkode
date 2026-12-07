import { describe, expect, it } from "vitest";
import { computerSecurity } from "./computerSecurity.ts";
import { cpace } from "./cpace.ts";
import { MAX_PIN_TRIES, type PairingStore } from "./PairingStore.ts";
import {
  type PhoneSecurityState,
  phoneSecurity,
  type StoredPairing,
} from "./phoneSecurity.ts";
import type { SecureMessage } from "./SecureMessage.ts";

const memoryStore = (pin: string) => {
  let tries = 0;
  const phones = new Map<string, { name: string; secret: Uint8Array }>();

  const store: PairingStore = {
    pin: () => pin,
    tries: () => tries,
    setTries: (next) => (tries = next),
    secretOf: (device) => phones.get(device)?.secret ?? null,
    addPhone: ({ device, name, secret }) =>
      phones.set(device, { name, secret }),
  };

  return { store, phones, tries: () => tries };
};

// A phone and computer joined directly, as the relay would (phone 1), with
// a hook to tamper with what passes between them.
const setup = (
  computerPin: string,
  tamper: (message: SecureMessage) => SecureMessage = (message) => message,
) => {
  const queue: Array<() => void> = [];

  const flush = () => {
    while (queue.length > 0) queue.shift()?.();
  };

  const states: Array<PhoneSecurityState> = [];
  const atPhone: Array<string> = [];
  const atComputer: Array<string> = [];
  let pairing: StoredPairing | null = null;

  const pairings = {
    read: () => pairing,
    write: (next: StoredPairing | null) => (pairing = next),
  };

  const memory = memoryStore(computerPin);

  const computer = computerSecurity({
    store: memory.store,
    send: (_phone, message) =>
      queue.push(() => {
        const text = phone.receive(tamper(message));
        if (text !== null) atPhone.push(text);
      }),
  });

  const phone = phoneSecurity({
    send: (message) =>
      queue.push(() => {
        const text = computer.receive(1, tamper(message));
        if (text !== null) atComputer.push(text);
      }),
    pairing: pairings,
    deviceName: "Test phone",
    onState: (state) => states.push(state),
  });

  return {
    phone,
    computer,
    memory,
    states,
    atPhone,
    atComputer,
    flush,
    pairings,
    last: () => states.at(-1),
  };
};

describe("cpace", () => {
  it("agrees on a key only when the PINs match", () => {
    const sid = new Uint8Array(16).fill(7);
    const phone = cpace({ pin: "123456", sid, role: "phone" });
    const computer = cpace({ pin: "123456", sid, role: "computer" });
    const stranger = cpace({ pin: "654321", sid, role: "computer" });
    expect(phone.finish(computer.share)).toEqual(computer.finish(phone.share));
    expect(phone.finish(stranger.share)).not.toEqual(
      stranger.finish(phone.share),
    );

    expect(phone.finish(new Uint8Array(32).fill(255))).toBeNull();
  });
});

describe("phone and computer security", () => {
  it("pairs with the PIN, then talks encrypted both ways", () => {
    const s = setup("123456");
    s.phone.begin();
    expect(s.last()).toEqual({ step: "needsPin", problem: null });
    expect(s.phone.pair("123456")).toBe(true);
    s.flush();
    expect(s.last()).toEqual({ step: "secure" });
    expect(s.memory.phones.get(s.pairings.read()!.device)?.name).toBe(
      "Test phone",
    );

    expect(s.memory.tries()).toBe(0);

    s.phone.send("hello computer");
    s.computer.send(1, "hello phone");
    s.flush();
    expect(s.atComputer).toEqual(["hello computer"]);
    expect(s.atPhone).toEqual(["hello phone"]);

    // Next connection: no PIN, fresh keys.
    s.phone.end();
    s.computer.forget(1);
    s.phone.begin();
    s.flush();
    expect(s.last()).toEqual({ step: "secure" });
  });

  it("refuses a wrong PIN, and locks after too many", () => {
    const s = setup("123456");
    s.phone.begin();
    s.phone.pair("000000");
    s.flush();
    expect(s.last()).toEqual({ step: "needsPin", problem: "wrongPin" });
    expect(s.memory.tries()).toBe(1);

    for (let i = 1; i < MAX_PIN_TRIES; i++) {
      s.phone.pair("000000");
      s.flush();
    }

    // Locked: even the right PIN is refused now.
    s.phone.pair("123456");
    s.flush();
    expect(s.last()).toEqual({ step: "needsPin", problem: "locked" });
    expect(s.pairings.read()).toBeNull();
  });

  it("asks for the PIN again when the computer forgot the phone", () => {
    const s = setup("123456");
    s.pairings.write({ device: "gone", secret: btoa("x".repeat(32)) });
    s.phone.begin();
    s.flush();
    expect(s.last()).toEqual({ step: "needsPin", problem: "unknownPhone" });
    expect(s.pairings.read()).toBeNull();
  });

  it("can't be joined by someone in the middle swapping keys", () => {
    const s = setup("123456");
    s.phone.begin();
    s.phone.pair("123456");
    s.flush();
    s.phone.end();
    s.computer.forget(1);

    // The relay swaps the computer's fresh key for its own.
    const swapped = setup("123456", (message) =>
      message.t === "accept"
        ? { ...message, key: btoa("k".repeat(32)) }
        : message,
    );

    swapped.pairings.write(s.pairings.read());
    for (const [device, phone] of s.memory.phones)
      swapped.memory.store.addPhone({ device, ...phone });
    swapped.phone.begin();
    swapped.flush();
    expect(swapped.last()).toEqual({ step: "starting" });
    expect(swapped.computer.isSecure(1)).toBe(false);
  });

  it("drops a connection whose messages were tampered with", () => {
    let tampering = false;

    const s = setup("123456", (message) =>
      tampering && message.t === "sealed"
        ? { ...message, box: btoa("nope") }
        : message,
    );

    s.phone.begin();
    s.phone.pair("123456");
    s.flush();
    tampering = true;
    s.phone.send("secret");
    s.flush();
    expect(s.atComputer).toEqual([]);
    expect(s.computer.isSecure(1)).toBe(false);
  });
});
