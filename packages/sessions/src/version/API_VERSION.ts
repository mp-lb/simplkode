/**
 * The version of the interface clients use: the sessions interface and the
 * app's calls (`@mp-lb/simplkode-app`). The window always matches its own
 * server, but a phone or another computer may be older or newer than the
 * computer it reaches, so they compare ranges first (see `MIN_API_VERSION`).
 *
 * Bump it only for a change older clients can't read, or that older servers
 * can't serve: removing or renaming a call or a field, changing what one
 * means, or adding a value to a union old clients decode. Adding an optional
 * field or a new call doesn't need a bump (unknown fields are ignored); a
 * new feature that older servers lack can be a capability (`CAPABILITIES`).
 */
export const API_VERSION = 1;
