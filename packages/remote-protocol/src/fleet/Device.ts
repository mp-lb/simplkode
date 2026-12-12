/**
 * A device in the fleet, as it introduces itself to the relay when it
 * connects: its own id (made once, kept), its name for people, whether it
 * serves chats (a computer) or only drives them (a phone), and its public
 * keys (`key`, opaque to the relay; see `deviceKeys`).
 */
export interface Device {
  readonly id: string;
  readonly name: string;
  readonly serves: boolean;
  readonly key: string;
}

/** A device as the relay lists it: whether it's connected, and when it last was. */
export interface ListedDevice extends Device {
  readonly online: boolean;
  /** When it was last connected (ms since the epoch); now, while online. */
  readonly lastSeen: number;
}
