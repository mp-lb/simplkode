import * as Schema from "effect/Schema";

/** Where a remote client reads the server's descriptor, before anything else. */
export const SERVER_DESCRIPTOR_PATH = "/descriptor";

/** What a server tells a remote client about itself, to check they can talk. */
export const ServerDescriptor = Schema.Struct({
  /** The server's `API_VERSION`. */
  apiVersion: Schema.Int,
  /** The server's `MIN_API_VERSION`; missing means `apiVersion`. */
  minApiVersion: Schema.optional(Schema.Int),
  /** The server's `CAPABILITIES`; missing means none. */
  capabilities: Schema.optional(Schema.Array(Schema.String)),
  /** The simplkode release it's part of, such as "0.1.3". */
  appVersion: Schema.String,
});
export type ServerDescriptor = typeof ServerDescriptor.Type;
