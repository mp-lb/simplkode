import { relayCloseCodes } from "@mp-lb/simplcode-remote-protocol";
import { afterEach, describe, expect, it } from "vitest";
import type { RelayLimits } from "./RelayLimits.ts";
import { startRelay } from "./startRelay.ts";

const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

// Tokens are "token-<user>"; anything else is refused.
const verifyToken = async (token: string) =>
  token.startsWith("token-") ? token.slice(6) : null;

const relay = async (limits: Partial<RelayLimits> = {}) => {
  const started = await startRelay({ verifyToken, limits });
  cleanups.push(() => started.stop());
  return started;
};

const connect = (url: string, role: string, token?: string) => {
  const socket = new WebSocket(`${url}/v1/connect?role=${role}`);
  const messages: Array<Record<string, unknown>> = [];
  let closeCode: number | null = null;
  let failed = false;
  socket.addEventListener("open", () => {
    if (token) socket.send(JSON.stringify({ type: "hello", token }));
  });

  socket.addEventListener("message", (event: MessageEvent<unknown>) => {
    messages.push(JSON.parse(String(event.data)) as Record<string, unknown>);
  });

  socket.addEventListener("close", (event) => (closeCode = event.code));
  // Node's WebSocket reports a refused handshake as an error, without a close.
  socket.addEventListener("error", () => (failed = true));
  cleanups.push(() => socket.close());

  return {
    send: (message: object) => socket.send(JSON.stringify(message)),
    close: () => socket.close(),
    messages,
    last: () => messages.at(-1),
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
  it("refuses a bad role, and a token it can't verify", async () => {
    const { url } = await relay();
    const badRole = connect(url, "admin", "token-ada");
    const badToken = connect(url, "phone", "forged");

    await until(() => badRole.ended() && badToken.ended());
    expect(badToken.closeCode()).toBe(relayCloseCodes.unauthorized);
    expect(badRole.messages).toEqual([]);
  });

  it("joins a person's computer and phones, and routes between them", async () => {
    const { url } = await relay();
    const bridge = connect(url, "bridge", "token-ada");
    await until(() => bridge.messages.length === 1);
    expect(bridge.last()).toEqual({ type: "peer", present: false });

    const phone = connect(url, "phone", "token-ada");
    const other = connect(url, "phone", "token-ada");
    const stranger = connect(url, "phone", "token-bob");
    await until(
      () => phone.messages.length === 1 && other.messages.length === 1,
    );

    expect(phone.last()).toEqual({ type: "peer", present: true });
    expect(bridge.last()).toEqual({ type: "peer", present: true });

    // A phone's envelope reaches the bridge, tagged with that phone.
    phone.send({ t: "open", stream: 1, path: "/sessions" });
    await until(() => bridge.last()?.t === "open");
    const tagged = bridge.last() as { phone: number };
    expect(bridge.last()).toMatchObject({
      t: "open",
      stream: 1,
      path: "/sessions",
    });

    // The bridge's reply reaches only that phone, untagged.
    bridge.send({ t: "data", stream: 1, data: "hi", phone: tagged.phone });
    await until(() => phone.last()?.t === "data");
    expect(phone.last()).toEqual({ t: "data", stream: 1, data: "hi" });
    expect(other.messages).toHaveLength(1);
    await until(() => stranger.messages.length === 1);
    expect(stranger.last()).toEqual({ type: "peer", present: false });
  });

  it("tells the bridge when a phone goes, and replaces an older computer", async () => {
    const { url } = await relay();
    const bridge = connect(url, "bridge", "token-ada");
    const phone = connect(url, "phone", "token-ada");
    await until(() => bridge.last()?.present === true);
    phone.send({ t: "open", stream: 1, path: "/app" });
    await until(() => bridge.last()?.t === "open");
    const { phone: id } = bridge.last() as { phone: number };

    const newer = connect(url, "bridge", "token-ada");
    await until(() => bridge.closeCode() === relayCloseCodes.replaced);
    await until(() => newer.last()?.present === true);

    phone.close();
    await until(() => newer.messages.some((m) => m.type === "left"));
    expect(newer.messages).toContainEqual({ type: "left", phone: id });
  });

  it("limits how many phones a person connects", async () => {
    const { url } = await relay({ phonesPerUser: 1 });
    connect(url, "phone", "token-ada");
    const second = connect(url, "phone", "token-ada");
    await until(() => second.ended());
    expect(second.closeCode()).toBe(4029);
  });

  it("slows down a bridge that sends too fast, instead of dropping it", async () => {
    const { url } = await relay({ bridgeMessagesPerSecond: 5 });
    const bridge = connect(url, "bridge", "token-ada");
    const phone = connect(url, "phone", "token-ada");
    await until(() => bridge.last()?.present === true);
    phone.send({ t: "open", stream: 1, path: "/sessions" });
    await until(() => bridge.last()?.t === "open");
    const { phone: id } = bridge.last() as { phone: number };

    for (let i = 0; i < 12; i++)
      bridge.send({ t: "data", stream: 1, data: String(i), phone: id });
    await until(() => phone.last()?.data === "11");
    expect(phone.messages.filter((m) => m.t === "data")).toHaveLength(12);
    expect(bridge.ended()).toBe(false);
  });

  it("asks a connection that waits too long for the other side to reconnect", async () => {
    const { url } = await relay({ waitMs: 100 });
    const bridge = connect(url, "bridge", "token-ada");
    await until(() => bridge.ended());
    expect(bridge.closeCode()).toBe(1001);

    const paired = connect(url, "bridge", "token-ada");
    const phone = connect(url, "phone", "token-ada");
    await until(() => phone.last()?.present === true);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(paired.ended() || phone.ended()).toBe(false);
  });
});
