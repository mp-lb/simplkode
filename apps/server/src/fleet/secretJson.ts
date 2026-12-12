import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { ServerSecretStore } from "../auth/ServerSecretStore.ts";

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/**
 * A JSON value kept in the server's secrets folder under `name`: `read`
 * gives null when it's missing or unreadable, `write(null)` removes it.
 */
export const secretJson = <A>(
  secrets: ServerSecretStore["Service"],
  name: string,
  isValid: (value: unknown) => value is A,
) => ({
  read: secrets.get(name).pipe(
    Effect.map((bytes) => {
      if (Option.isNone(bytes)) return null;
      try {
        const value: unknown = JSON.parse(decoder.decode(bytes.value));
        return isValid(value) ? value : null;
      } catch {
        return null;
      }
    }),
    Effect.orElseSucceed(() => null),
  ),
  write: (value: A | null) =>
    value === null
      ? secrets.remove(name)
      : secrets.set(name, encoder.encode(JSON.stringify(value))),
});
