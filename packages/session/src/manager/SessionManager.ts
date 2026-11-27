import type {
  AgentEvent,
  AgentSession,
} from "@mp-lb/simplcode-interim-provider-core";
import { applyAgentEvent } from "../reducer/applyAgentEvent";
import {
  createSessionInputSchema,
  type CreateSessionInput,
} from "../schemas/createSessionInputSchema";
import {
  sendMessageInputSchema,
  type SendMessageInput,
} from "../schemas/sendMessageInputSchema";
import type { Session } from "../schemas/sessionSchema";
import type { SessionSummary } from "../schemas/sessionSummarySchema";
import { toSessionSummary } from "../schemas/toSessionSummary";
import { deriveTitle } from "./deriveTitle";
import type { SessionManagerOptions } from "./SessionManagerOptions";

/**
 * Owns every session: their state, the live provider sessions behind them,
 * and persistence. Hosts call it with validated or untrusted input alike.
 */
export class SessionManager {
  private readonly sessions = new Map<string, Session>();
  private readonly live = new Map<string, AgentSession>();
  private readonly options: SessionManagerOptions;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(options: SessionManagerOptions) {
    this.options = options;
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? (() => crypto.randomUUID());
  }

  /** Loads saved sessions. Turns cut off by a previous exit are marked idle. */
  async load(): Promise<void> {
    for (const session of await this.options.store.loadAll()) {
      const status = session.status === "running" ? "idle" : session.status;
      this.sessions.set(session.id, { ...session, status });
    }
  }

  list(): SessionSummary[] {
    return [...this.sessions.values()]
      .map(toSessionSummary)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  /** Creates a session and sends its first message. */
  create(input: CreateSessionInput): Session {
    const { providerId, cwd, text } = createSessionInputSchema.parse(input);
    this.requireProvider(providerId);

    const now = this.now();

    const session: Session = {
      id: this.newId(),
      title: deriveTitle(text),
      providerId,
      cwd,
      status: "idle",
      createdAt: now,
      updatedAt: now,
      providerSessionId: null,
      items: [],
    };

    this.sessions.set(session.id, session);
    this.send({ sessionId: session.id, text });
    return this.sessions.get(session.id) ?? session;
  }

  send(input: SendMessageInput): void {
    const { sessionId, text } = sendMessageInputSchema.parse(input);
    const session = this.requireSession(sessionId);
    const now = this.now();

    const item = {
      kind: "user_message" as const,
      id: this.newId(),
      text,
      createdAt: now,
    };

    this.commit(
      {
        ...session,
        status: "running",
        updatedAt: now,
        items: [...session.items, item],
      },
      [item],
    );

    try {
      this.connect(sessionId).send(text);
    } catch (error) {
      this.handleEvent(sessionId, {
        type: "turn_failed",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async interrupt(sessionId: string): Promise<void> {
    await this.live.get(sessionId)?.interrupt();
  }

  /** Ends every live provider session, for app shutdown. */
  closeAll(): void {
    for (const agent of this.live.values()) agent.close();
    this.live.clear();
  }

  private connect(sessionId: string): AgentSession {
    const existing = this.live.get(sessionId);
    if (existing) return existing;

    const session = this.requireSession(sessionId);

    const agent = this.requireProvider(session.providerId).startSession({
      cwd: session.cwd,
      ...(session.providerSessionId
        ? { resume: session.providerSessionId }
        : {}),
      onEvent: (event) => this.handleEvent(sessionId, event),
    });

    this.live.set(sessionId, agent);
    return agent;
  }

  private handleEvent(sessionId: string, event: AgentEvent): void {
    // The next message starts a fresh provider session that resumes this one.
    if (event.type === "session_ended") this.live.delete(sessionId);

    const session = this.sessions.get(sessionId);
    if (!session) return;

    const applied = applyAgentEvent(session, event, {
      now: this.now(),
      newId: this.newId,
    });

    this.commit(applied.session, applied.changedItems, {
      save: event.type !== "text_delta",
    });
  }

  private commit(
    next: Session,
    changedItems: Session["items"],
    { save = true }: { save?: boolean } = {},
  ): void {
    const previous = this.sessions.get(next.id);
    this.sessions.set(next.id, next);

    if (!previous || previous.status !== next.status)
      this.options.onChange({
        type: "summary",
        summary: toSessionSummary(next),
      });
    for (const item of changedItems)
      this.options.onChange({ type: "item", sessionId: next.id, item });

    if (save)
      this.options.store
        .save(next)
        .catch((error: unknown) => this.options.onSaveError?.(error));
  }

  private requireSession(sessionId: string): Session {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Unknown session: ${sessionId}`);
    return session;
  }

  private requireProvider(providerId: string) {
    const provider = this.options.providers.find(
      (candidate) => candidate.id === providerId,
    );

    if (!provider) throw new Error(`Unknown provider: ${providerId}`);
    return provider;
  }
}
