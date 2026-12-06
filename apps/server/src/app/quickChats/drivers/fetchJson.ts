import { responseError } from "./responseError.ts";

/** GETs JSON from a provider with the user's key as a bearer token. */
export async function fetchJson(input: {
  readonly provider: string;
  readonly url: string;
  readonly key: string;
  readonly signal: AbortSignal;
}): Promise<unknown> {
  const response = await fetch(input.url, {
    signal: input.signal,
    headers: { authorization: `Bearer ${input.key}` },
  });

  if (!response.ok) throw await responseError(input.provider, response);

  return response.json();
}
