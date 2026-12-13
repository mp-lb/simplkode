const PREFIX = "draft:";
const LENGTH = 8;

/**
 * A draft's short reference: the first characters of its id after
 * `draft:`, as the app shows it on a draft an agent created. Agents and
 * the user can both name a draft by it.
 */
export function draftRef(id: string): string {
  const rest = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : id;
  return rest.slice(0, LENGTH);
}
