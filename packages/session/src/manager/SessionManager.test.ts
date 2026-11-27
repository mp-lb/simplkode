import { describe, expect, it, vi } from "vitest";
import type { SessionChange } from "../schemas/sessionChangeSchema";
import type { Session } from "../schemas/sessionSchema";
import { createFakeProvider } from "../testing/createFakeProvider";
import { createTestSession } from "../testing/createTestSession";
import { SessionManager } from "./SessionManager";

const setup = (saved: Session[] = []) => {
  const fake = createFakeProvider();
  const changes: SessionChange[] = [];

  const store = {
    loadAll: vi.fn(async () => saved),
    save: vi.fn(async () => {}),
  };

  let id = 0;

  const manager = new SessionManager({
    providers: [fake.provider],
    store,
    onChange: (change) => changes.push(change),
    now: () => "2026-01-01T00:00:00.000Z",
    newId: () => `id-${++id}`,
  });

  return { manager, fake, changes, store };
};

describe("SessionManager", () => {
  it("creates a session by sending its first message", () => {
    const { manager, fake, changes } = setup();

    const session = manager.create({
      providerId: "fake",
      cwd: "/work",
      text: "Fix the tests",
    });

    expect(session).toMatchObject({
      title: "Fix the tests",
      status: "running",
      items: [{ kind: "user_message", text: "Fix the tests" }],
    });

    expect(fake.started[0]).toMatchObject({ cwd: "/work" });
    expect(fake.started[0]).not.toHaveProperty("resume");
    expect(fake.session.send).toHaveBeenCalledWith("Fix the tests");
    expect(changes.map((change) => change.type)).toEqual(["summary", "item"]);
  });

  it("applies provider events and reuses the live session", () => {
    const { manager, fake } = setup();

    const { id } = manager.create({
      providerId: "fake",
      cwd: "/w",
      text: "Hi",
    });

    fake.emit({ type: "message_completed", messageId: "m1", text: "Hello" });
    fake.emit({ type: "turn_completed" });
    manager.send({ sessionId: id, text: "Again" });

    expect(fake.started).toHaveLength(1);
    expect(manager.get(id)?.items.map((item) => item.kind)).toEqual([
      "user_message",
      "assistant_message",
      "user_message",
    ]);
  });

  it("resumes the provider conversation after a restart", async () => {
    const { manager, fake } = setup([
      createTestSession({ providerSessionId: "claude-1", status: "running" }),
    ]);

    await manager.load();

    expect(manager.list()[0]?.status).toBe("idle");
    manager.send({ sessionId: "session-1", text: "Continue" });
    expect(fake.started[0]?.resume).toBe("claude-1");
  });

  it("turns a provider start failure into an error item", () => {
    const { manager, fake } = setup();

    fake.provider.startSession = () => {
      throw new Error("Claude Code is not installed");
    };

    const session = manager.create({
      providerId: "fake",
      cwd: "/w",
      text: "Hi",
    });

    expect(manager.get(session.id)).toMatchObject({
      status: "error",
      items: [
        { kind: "user_message" },
        { kind: "error", message: "Claude Code is not installed" },
      ],
    });
  });

  it("does not save on every streamed token", () => {
    const { manager, fake, store } = setup();
    manager.create({ providerId: "fake", cwd: "/w", text: "Hi" });
    store.save.mockClear();

    fake.emit({ type: "text_delta", messageId: "m1", text: "a" });
    expect(store.save).not.toHaveBeenCalled();
  });

  it("rejects unknown providers and empty messages", () => {
    const { manager } = setup();
    expect(() =>
      manager.create({ providerId: "nope", cwd: "/w", text: "Hi" }),
    ).toThrow("Unknown provider");

    expect(() =>
      manager.create({ providerId: "fake", cwd: "/w", text: "  " }),
    ).toThrow();
  });
});
