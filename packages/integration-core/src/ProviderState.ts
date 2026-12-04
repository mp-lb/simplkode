/** How the engine sees an integration's agent provider. */
export interface ProviderState {
  readonly installed: boolean;
  readonly version: string | null;
  /** Null when it isn't known yet, or the provider needs no sign-in. */
  readonly signedIn: boolean | null;
  /** Whether chats can start with it now. */
  readonly ready: boolean;
  /** What's wrong or missing, when it isn't ready. */
  readonly message: string | null;
}
