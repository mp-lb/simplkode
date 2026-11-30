import { ChatAttachment } from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

const encode = Schema.encodeSync(Schema.fromJsonString(ChatAttachment));
const decode = Schema.decodeUnknownOption(
  Schema.fromJsonString(ChatAttachment),
);

/**
 * Prepared uploads by attachment id, in `session_uploads`, so a prompt can
 * send an attachment uploaded before a restart (as a draft's can).
 */
export const makeUploads = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  return {
    remember: (attachment: ChatAttachment) =>
      sql`
        INSERT INTO session_uploads (attachment_id, attachment_json, created_at)
        VALUES (${attachment.id}, ${encode(attachment)}, ${new Date().toISOString()})
        ON CONFLICT (attachment_id) DO NOTHING
      `.pipe(Effect.asVoid, Effect.orDie),
    find: (id: string) =>
      sql<{ readonly json: string }>`
        SELECT attachment_json AS json FROM session_uploads WHERE attachment_id = ${id}
      `.pipe(
        Effect.map((rows) =>
          rows[0] === undefined
            ? undefined
            : Option.getOrUndefined(decode(rows[0].json)),
        ),
        Effect.orDie,
      ),
  };
});

export type Uploads = Effect.Success<typeof makeUploads>;
