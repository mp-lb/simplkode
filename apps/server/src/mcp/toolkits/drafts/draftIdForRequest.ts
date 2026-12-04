import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";

const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * Generates a new-chat draft id (`draft:<id>`). Reusing `clientRequestId` in
 * the same MCP session namespace produces the same id so retries are idempotent.
 */
export const draftIdForRequest = (
  requestNamespace: string,
  clientRequestId: string | undefined,
): Effect.Effect<string, never, Digest.Digest | SecureRandom.SecureRandom> =>
  clientRequestId === undefined
    ? Effect.gen(function* () {
        const random = yield* SecureRandom.SecureRandom;
        return `draft:${yield* random.uuidV4()}`;
      })
    : Effect.gen(function* () {
        const digest = yield* Digest.Digest;
        const payload = new TextEncoder().encode(
          `${requestNamespace}\0create_draft\0${clientRequestId}`,
        );
        const hash = yield* digest
          .digest(Digest.sha256, payload)
          .pipe(Effect.orDie);
        return `draft:${bytesToHex(hash).slice(0, 32)}`;
      });
