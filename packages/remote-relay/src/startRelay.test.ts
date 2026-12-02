import { afterEach, describe, expect, it } from "vitest";
import { REPLACED_CLOSE_CODE } from "@mp-lb/simplcode-remote-protocol";
import { startRelay } from "./startRelay.ts";

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

const channel = "a".repeat(22);

const connect = (url: string) => {
  const socket = new WebSocket(url);
  const messages: Array<string> = [];
  let closeCode: number | null = null;
  let failed = false;
  socket.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (typeof event.data === "string") messages.push(event.data);
  });

  socket.addEventListener("close", (event) => (closeCode = event.code));
  // Node's WebSocket reports a refused handshake as an error, without a close.
  socket.addEventListener("error", () => (failed = true));
  cleanups.push(() => socket.close());

  return {
    socket,
    messages,
    closeCode: () => closeCode,
    ended: () => failed || closeCode !== null,
  };
};

const until = async (check: () => boolean) => {
  const start = Date.now();

  while (!check()) {
    if (Date.now() - start > 3000) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

describe("startRelay", () => {
  it("refuses connections without a valid channel and role", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());
    const bad = connect(`${relay.url}/v1/connect?channel=short&role=phone`);

    await until(() => bad.ended());
    expect(bad.messages).toEqual([]);
  });

  it("tells each end about the other, and lets a newer connection take over", async () => {
    const relay = await startRelay({});
    cleanups.push(() => relay.stop());

    const url = (role: string) =>
      `${relay.url}/v1/connect?channel=${channel}&role=${role}`;

    const bridge = connect(url("bridge"));
    await until(() => bridge.messages.length === 1);
    expect(JSON.parse(bridge.messages[0] ?? "")).toEqual({
      type: "peer",
      present: false,
    });

    const phone = connect(url("phone"));
    await until(
      () => phone.messages.length === 1 && bridge.messages.length === 2,
    );

    expect(JSON.parse(phone.messages[0] ?? "")).toEqual({
      type: "peer",
      present: true,
    });

    const newer = connect(url("phone"));
    await until(() => phone.closeCode() === REPLACED_CLOSE_CODE);
    await until(() => newer.messages.length === 1);
    expect(JSON.parse(newer.messages[0] ?? "")).toEqual({
      type: "peer",
      present: true,
    });
  });
});
