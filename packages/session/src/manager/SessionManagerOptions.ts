import type { AgentProvider } from "@mp-lb/simplcode-interim-provider-core";
import type { SessionChange } from "../schemas/sessionChangeSchema";
import type { SessionStore } from "./SessionStore";

export type SessionManagerOptions = {
  providers: AgentProvider[];
  store: SessionStore;
  onChange: (change: SessionChange) => void;
  /** Overridable for tests. */
  now?: () => string;
  newId?: () => string;
  /** Called when saving fails; saving never interrupts a session. */
  onSaveError?: (error: unknown) => void;
};
