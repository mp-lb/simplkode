import type {
  AgentProvider,
  AgentSessionOptions,
} from "@mp-lb/simplcode-interim-provider-core";
import { vi } from "vitest";

/** A provider whose sessions record calls and let tests emit events. */
export const createFakeProvider = () => {
  const started: AgentSessionOptions[] = [];

  const session = {
    send: vi.fn(),
    interrupt: vi.fn(async () => {}),
    close: vi.fn(),
  };

  const provider: AgentProvider = {
    id: "fake",
    label: "Fake",
    startSession: (options) => {
      started.push(options);
      return session;
    },
  };

  const emit: AgentSessionOptions["onEvent"] = (event) =>
    started.at(-1)?.onEvent(event);

  return { provider, session, started, emit };
};
