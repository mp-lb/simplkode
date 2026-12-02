/** The two ends of a pairing: the bridge beside Simplcode, and the phone. */
export type RemoteRole = "bridge" | "phone";

export const otherRole = (role: RemoteRole): RemoteRole =>
  role === "bridge" ? "phone" : "bridge";
