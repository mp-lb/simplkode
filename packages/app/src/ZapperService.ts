import * as Schema from "effect/Schema";

/** One service in a repo's Zapper status. */
export const ZapperService = Schema.Struct({
  service: Schema.String,
  status: Schema.Literals(["up", "down", "pending"]),
  type: Schema.Literals(["native", "docker"]),
});
export type ZapperService = typeof ZapperService.Type;
