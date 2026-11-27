import type { Session } from "../schemas/sessionSchema";

/** Where sessions are kept between app launches. The host supplies it. */
export type SessionStore = {
  loadAll: () => Promise<Session[]>;
  save: (session: Session) => Promise<void>;
};
