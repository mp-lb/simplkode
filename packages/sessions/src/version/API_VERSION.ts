/**
 * The version of the interface clients use: the sessions interface and the
 * app's calls (`@mp-lb/simplkode-app`). The window always matches its own
 * server, but a phone may be older or newer than the computer it reaches,
 * so they compare this first and refuse to talk if it differs.
 *
 * Bump it only for a change older clients can't read, or that older servers
 * can't serve: removing or renaming a call or a field, changing what one
 * means, or adding a value to a union old clients decode. Adding an optional
 * field or a new call doesn't need a bump (unknown fields are ignored).
 */
export const API_VERSION = 1;
