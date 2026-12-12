import {
  API_VERSION,
  CAPABILITIES,
  MIN_API_VERSION,
  SERVER_DESCRIPTOR_PATH,
} from "@mp-lb/simplkode-sessions";
import { describe, expect, it } from "vitest";
import { simplkodeAdapter } from "./simplkodeAdapter.ts";

const adapter = simplkodeAdapter({
  httpBaseUrl: "http://127.0.0.1:1",
  bearerToken: async () => "token",
  appVersion: "1.2.3",
});

const open = (path: string) =>
  new Promise<{ messages: Array<string>; reason: string | undefined }>(
    (resolve) => {
      const messages: Array<string> = [];

      adapter.open(path, {
        onMessage: (data) => messages.push(data),
        onClose: (reason) => resolve({ messages, reason }),
      });
    },
  );

describe("simplkodeAdapter", () => {
  it("answers the descriptor itself, then closes", async () => {
    const { messages } = await open(SERVER_DESCRIPTOR_PATH);
    expect(messages.map((m) => JSON.parse(m) as unknown)).toEqual([
      {
        apiVersion: API_VERSION,
        minApiVersion: MIN_API_VERSION,
        capabilities: CAPABILITIES,
        appVersion: "1.2.3",
      },
    ]);
  });

  it("refuses paths the phone may not reach", async () => {
    const { messages, reason } = await open("/admin");
    expect(messages).toEqual([]);
    expect(reason).toBe("/admin isn't available remotely");
  });
});
