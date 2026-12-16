import * as Schema from "effect/Schema";

/** Where this computer stands with another one (see `ComputerState`). */
export const FleetComputerState = Schema.Union([
  Schema.Struct({ status: Schema.Literal("connecting") }),
  Schema.Struct({ status: Schema.Literal("online") }),
  Schema.Struct({ status: Schema.Literal("offline") }),
  Schema.Struct({
    status: Schema.Literal("needsUpdate"),
    update: Schema.Literals(["computer", "thisDevice"]),
  }),
  Schema.Struct({ status: Schema.Literal("notAllowed") }),
]);
export type FleetComputerState = typeof FleetComputerState.Type;

/** What a computer runs (see `ComputerVersion`). */
export const FleetComputerVersion = Schema.Struct({
  appVersion: Schema.String,
  capabilities: Schema.Array(Schema.String),
});

/** Another computer on the account, and how this one reaches it. */
export const FleetComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** When it was last connected (ms since the epoch); now, while it is. */
  lastSeen: Schema.Number,
  state: FleetComputerState,
  /** What it ran when last online; null until then. */
  version: Schema.NullOr(FleetComputerVersion),
});
export type FleetComputer = typeof FleetComputer.Type;

/** A device on the account that isn't a computer, such as a phone. */
export const FleetDevice = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  lastSeen: Schema.Number,
});
export type FleetDevice = typeof FleetDevice.Type;

/** A device that joined the account since this computer last looked. */
export const NewFleetDevice = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** Whether it's a computer. */
  serves: Schema.Boolean,
  /** When this computer first saw it (ms since the epoch). */
  firstSeen: Schema.Number,
});
export type NewFleetDevice = typeof NewFleetDevice.Type;

/**
 * This computer's place in the fleet: the MAP Lab account it's signed in to
 * (signing in is the one switch), its link to the relay, and the account's
 * other computers and devices.
 */
export const FleetState = Schema.Struct({
  account: Schema.Struct({
    /** Who's signed in, or null when signed out. */
    user: Schema.NullOr(
      Schema.Struct({
        id: Schema.String,
        email: Schema.NullOr(Schema.String),
        name: Schema.NullOr(Schema.String),
      }),
    ),
    /** While a browser sign-in is under way. */
    signingIn: Schema.Boolean,
    /** The sign-in page under way, to open on another machine if need be. */
    signInUrl: Schema.NullOr(Schema.String),
    /** Why the last sign-in failed, until the next one. */
    error: Schema.NullOr(Schema.String),
  }),
  /** This computer, as the fleet knows it. */
  self: Schema.Struct({ id: Schema.String, name: Schema.String }),
  /** The link to the relay; `off` while signed out. */
  relay: Schema.Literals([
    "off",
    "connecting",
    "connected",
    "replaced",
    "unauthorized",
    "closed",
  ]),
  lastSettingsSync: Schema.optional(Schema.Number),
  computers: Schema.Array(FleetComputer),
  devices: Schema.Array(FleetDevice),
  /**
   * Devices that joined since the person last looked, to announce: joining
   * needs only the account, so no device joins silently.
   */
  newDevices: Schema.Array(NewFleetDevice),
  /** The phone page, where a phone signs in to join. */
  phoneUrl: Schema.String,
});
export type FleetState = typeof FleetState.Type;
