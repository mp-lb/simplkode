/**
 * `label`, or `label 2`, `label 3` and so on: the first that none of
 * `others` has, ignoring case.
 */
export function uniqueLabel(
  label: string,
  others: ReadonlyArray<string>,
): string {
  const taken = new Set(others.map((other) => other.trim().toLowerCase()));
  if (!taken.has(label.toLowerCase())) return label;
  let n = 2;
  while (taken.has(`${label} ${n}`.toLowerCase())) n += 1;
  return `${label} ${n}`;
}
