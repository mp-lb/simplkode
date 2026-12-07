import { AppSettings } from "@mp-lb/simplkode-app";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const decode = Schema.decodeUnknownOption(AppSettings);

/**
 * The settings stored as `json`, with `defaults` for any it doesn't have
 * (say, a setting added since they were saved). Unreadable settings give
 * just the defaults.
 */
export function readStoredSettings(
  json: string | undefined,
  defaults: AppSettings,
): AppSettings {
  if (json === undefined) return defaults;
  try {
    const stored: unknown = JSON.parse(json);
    if (typeof stored !== "object" || stored === null) return defaults;
    return Option.getOrElse(decode({ ...defaults, ...stored }), () => defaults);
  } catch {
    return defaults;
  }
}
