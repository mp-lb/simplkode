import { KeyRejected } from "./KeyRejected.ts";

/**
 * The error for a provider's failed HTTP response: `KeyRejected` for 401 or
 * 403, otherwise one carrying the provider's own message where it gave one.
 */
export async function responseError(
  provider: string,
  response: Response,
): Promise<Error> {
  if (response.status === 401 || response.status === 403)
    return new KeyRejected(provider);

  const body = await response.text().catch(() => "");
  let message = body.slice(0, 300);

  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: unknown } | string;
    };

    const error = parsed.error;
    if (typeof error === "string") message = error;
    else if (typeof error?.message === "string") message = error.message;
  } catch {
    // Not JSON: the start of the body will do.
  }

  return new Error(
    `${provider} answered ${response.status}${message ? `: ${message}` : "."}`,
  );
}
