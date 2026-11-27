import type {
  CreateSessionInput,
  SendMessageInput,
  Session,
  SessionChange,
  SessionSummary,
} from "@mp-lb/simplcode-session"

export type ProviderOption = { id: string; label: string }

export type SessionDefaults = { cwd: string; providers: ProviderOption[] }

/** `window.simplcode.sessions`, served by apps/desktop/src/sessions. */
export type SessionsBridge = {
  list: () => Promise<SessionSummary[]>
  get: (sessionId: string) => Promise<Session | null>
  create: (input: CreateSessionInput) => Promise<Session>
  send: (input: SendMessageInput) => Promise<void>
  interrupt: (sessionId: string) => Promise<void>
  defaults: () => Promise<SessionDefaults>
  pickFolder: () => Promise<string | null>
  onChange: (listener: (change: SessionChange) => void) => () => void
}
