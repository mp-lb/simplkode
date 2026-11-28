// Simplcode's own module (not ported from T3 Code): the runtime behind
// generated stubs for T3 features Simplcode doesn't port. See
// docs/internals/t3-port.md and `zap t t3port -- stub-cuts`.
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class SimplcodeUnsupportedError extends Error {
  readonly feature: string;

  constructor(feature: string) {
    super(`Simplcode doesn't support this T3 Code feature: ${feature}`);
    this.feature = feature;
    this.name = "SimplcodeUnsupportedError";
  }
}

/**
 * A placeholder for an export of an unported module. Reading members gives
 * more placeholders, so module-level references load; calling, constructing
 * or iterating one (as `yield*` does) throws `SimplcodeUnsupportedError`.
 */
export const unsupported = (module: string, name: string): any =>
  new Proxy(function unsupportedExport() {}, {
    get(target, property) {
      if (property === "prototype") return Reflect.get(target, property);
      if (property === "then") return undefined;

      if (property === Symbol.iterator) {
        return () => {
          throw new SimplcodeUnsupportedError(`${name} (${module})`);
        };
      }

      if (typeof property === "symbol") return undefined;

      return unsupported(module, `${name}.${property}`);
    },
    apply() {
      throw new SimplcodeUnsupportedError(`${name} (${module})`);
    },
    construct() {
      throw new SimplcodeUnsupportedError(`${name} (${module})`);
    },
  });

/** Layers of unported features provide nothing. */
export const unsupportedLayer: any = Layer.empty;

/** For layer factories: whatever they're given, they provide nothing. */
export const unsupportedLayerFactory: any = () => Layer.empty;

/**
 * Handlers for every RPC in a group, each failing as unsupported. Spread
 * them before the handlers Simplcode serves.
 */
export const unsupportedHandlers = (group: {
  readonly requests: ReadonlyMap<string, unknown>;
}): Record<string, () => Effect.Effect<never>> =>
  Object.fromEntries(
    [...group.requests.keys()].map((tag) => [
      tag,
      () => Effect.die(new SimplcodeUnsupportedError(`RPC ${tag}`)),
    ]),
  );

/**
 * A stub service: the given members answer, and every other member is a
 * placeholder that throws `SimplcodeUnsupportedError` when called.
 */
export const partlyUnsupported = <A extends object, K extends string = never>(
  module: string,
  name: string,
  members: A,
): A & UnsupportedMembers<K> =>
  new Proxy(members, {
    get(target, property) {
      if (typeof property === "symbol" || property in target)
        return Reflect.get(target, property);
      return unsupported(module, `${name}.${property}`);
    },
  }) as A & UnsupportedMembers<K>;

/** A member a stub service leaves out, typed so ported callers still compile. */
export type UnsupportedMember = (...args: Array<any>) => Effect.Effect<any, any>;

/** The named members a stub service leaves out. */
export type UnsupportedMembers<K extends string> = { readonly [P in K]: UnsupportedMember };
