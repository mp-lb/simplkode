/** What the relay logs: each connection signing in and closing. */
export type RelayEvent =
  | {
      readonly event: "joined";
      readonly role: "device" | "bridge" | "phone";
      readonly user: string;
    }
  | {
      readonly event: "closed";
      readonly role: "device" | "bridge" | "phone";
      /** Null if it never signed in. */
      readonly user: string | null;
      readonly code: number;
      readonly reason: string;
      readonly seconds: number;
      readonly messages: number;
      /** Times it sent too fast and was slowed down. */
      readonly throttled: number;
    };
