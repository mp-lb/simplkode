/** How many repos are added, as words: "No repos added", "1 repo added". */
export const reposAddedText = (count: number): string =>
  count === 0
    ? "No repos added"
    : `${count} ${count === 1 ? "repo" : "repos"} added`
