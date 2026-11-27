/** A question's chosen labels after the user clicks `label`. */
export function toggleAnswer(
  chosen: ReadonlyArray<string>,
  label: string,
  multiSelect: boolean
): string[] {
  if (!multiSelect) return [label]

  return chosen.includes(label)
    ? chosen.filter((candidate) => candidate !== label)
    : [...chosen, label]
}
