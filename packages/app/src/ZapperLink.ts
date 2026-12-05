import * as Schema from "effect/Schema";

/** One link exposed by a repo's Zapper config. */
export const ZapperLink = Schema.Struct({
  name: Schema.String,
  url: Schema.String,
  isHomepage: Schema.Boolean,
});
export type ZapperLink = typeof ZapperLink.Type;
