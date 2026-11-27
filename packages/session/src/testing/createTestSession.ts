import type { Session } from "../schemas/sessionSchema";

export const createTestSession = (
  overrides: Partial<Session> = {},
): Session => ({
  id: "session-1",
  title: "Test",
  providerId: "fake",
  cwd: "/work",
  status: "running",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  providerSessionId: null,
  items: [],
  ...overrides,
});
