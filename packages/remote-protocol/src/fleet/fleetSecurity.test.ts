import { describe, expect, it } from "vitest";
import type { SecureMessage } from "../secure/SecureMessage.ts";
import { newDeviceKeys } from "./deviceKeys.ts";
import {
  type DrivingSecurityState,
  drivingSecurity,
} from "./drivingSecurity.ts";
import { pairSecretOf } from "./pairSecretOf.ts";
import { servingSecurity } from "./servingSecurity.ts";

// A phone and a computer joined directly, as the relay would, each deriving
// the secret they share from the keys the relay passed on (which `swap` can
// replace), with a hook to tamper with what passes between them.
const setup = (
  options: {
    readonly swap?: boolean;
    readonly tamper?: (message: SecureMessage) => SecureMessage;
  } = {},
) => {
  const tamper = options.tamper ?? ((message) => message);
  const phoneKeys = newDeviceKeys();
  const computerKeys = newDeviceKeys();
  const relayKeys = newDeviceKeys();
  const queue: Array<() => void> = [];
  const states: Array<DrivingSecurityState> = [];
  const atPhone: Array<string> = [];
  const atComputer: Array<string> = [];

  const computer = servingSecurity({
    // A relay that lies hands the computer its own key as the phone's.
    secretWith: (device) =>
      pairSecretOf({
        mine: computerKeys,
        myId: "computer",
        theirKey: options.swap ? relayKeys.key : phoneKeys.key,
        theirId: device,
      }),
    send: (_device, message) =>
      queue.push(() => {
        const text = phone.receive(tamper(message));
        if (text !== null) atPhone.push(text);
      }),
  });

  const phone = drivingSecurity({
    device: "phone",
    secret: pairSecretOf({
      mine: phoneKeys,
      myId: "phone",
      theirKey: computerKeys.key,
      theirId: "computer",
    })!,
    send: (message) =>
      queue.push(() => {
        const text = computer.receive("phone", tamper(message));
        if (text !== null) atComputer.push(text);
      }),
    onState: (state) => states.push(state),
  });

  const flush = () => {
    while (queue.length > 0) queue.shift()?.();
  };

  return { phone, computer, states, atPhone, atComputer, flush };
};

describe("fleet security", () => {
  it("talks encrypted both ways with keys from the device list", () => {
    const s = setup();
    s.phone.begin();
    s.flush();
    expect(s.states.at(-1)).toBe("secure");
    s.phone.send("from the phone");
    s.computer.send("phone", "from the computer");
    s.flush();
    expect(s.atComputer).toEqual(["from the phone"]);
    expect(s.atPhone).toEqual(["from the computer"]);
  });

  it("can't be joined by a relay that swaps a device's key", () => {
    const s = setup({ swap: true });
    s.phone.begin();
    s.flush();
    expect(s.states.at(-1)).not.toBe("secure");
    expect(s.computer.isSecure("phone")).toBe(false);
  });

  it("drops a connection whose messages were tampered with", () => {
    let tampering = false;

    const s = setup({
      tamper: (message) =>
        tampering && message.t === "sealed"
          ? { ...message, box: btoa("nope") }
          : message,
    });

    s.phone.begin();
    s.flush();
    tampering = true;
    s.phone.send("secret");
    s.flush();
    expect(s.atComputer).toEqual([]);
    expect(s.computer.isSecure("phone")).toBe(false);
  });

  it("refuses a removed device", () => {
    const s = setup();
    s.phone.begin();
    s.flush();
    s.computer.refuse("phone");
    s.flush();
    expect(s.states.at(-1)).toBe("refused");
    expect(s.computer.isSecure("phone")).toBe(false);
  });
});
