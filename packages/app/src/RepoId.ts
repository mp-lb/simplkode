import * as Schema from "effect/Schema";

/** A repo's id: a UUID the server gives it when it's added, which never changes. */
export const RepoId = Schema.String.check(Schema.isUUID()).pipe(
  Schema.brand("RepoId"),
);
export type RepoId = typeof RepoId.Type;
