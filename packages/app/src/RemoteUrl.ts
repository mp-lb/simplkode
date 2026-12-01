import * as Schema from "effect/Schema";

const isUrl = (value: string) => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Where a repo is pushed to, as a URL such as `https://github.com/acme/app`.
 * Whether it fits the repo's type is checked when it's saved.
 */
export const RemoteUrl = Schema.String.check(
  Schema.makeFilter((value) => (isUrl(value) ? undefined : "expected a URL")),
);
export type RemoteUrl = typeof RemoteUrl.Type;
