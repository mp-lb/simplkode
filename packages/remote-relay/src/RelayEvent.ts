/** What the relay logs about each connection: signing in, and closing. */
export type RelayEvent =
  | {
      readonly event: "joined";
      readonly role: "bridge" | "phone";
      readonly user: string;
    }
  | {
      readonly event: "closed";
      readonly role: "bridge" | "phone";
      /** Null if it never signed in. */
      readonly user: string | null;
      readonly code: number;
      readonly reason: string;
      readonly seconds: number;
      readonly messages: number;
      /** Times it sent too fast and was slowed down. */
      readonly throttled: number;
    };
