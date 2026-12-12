// simplkode: stands in for T3 Code's packages/shared/src/generatedImageMarkdown.ts, without its
// markdown parser. A reply shows an image already when it names the path; an unclosed code fence
// is closed so the embeds after it render.
import { isUncPath, isWindowsDrivePath } from "@mp-lb/simplkode-shared/path";

function imageEmbed(path: string): string {
  // Forward slashes read the same in every client parser; UNC paths also need file: to
  // distinguish them from protocol-relative web URLs.
  const destination = isWindowsDrivePath(path)
    ? path.replaceAll("\\", "/")
    : isUncPath(path)
      ? `file:${path.replaceAll("\\", "/")}`
      : path;
  // Clients split `?`/`#`, decode `%` and `&` entities, and read POSIX backslashes as escapes;
  // line breaks end an angle destination.
  const escaped = destination
    .replace(/[%?#&\\\r\n]/g, encodeURIComponent)
    .replace(/[<>]/g, "\\$&");
  return `![](<${escaped}>)`;
}

function unclosedFence(text: string): string | undefined {
  let open: string | undefined;
  for (const line of text.split(/\r\n|\r|\n/)) {
    const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence === undefined) continue;
    if (open === undefined) open = fence;
    else if (
      fence[0] === open[0] &&
      fence.length >= open.length &&
      /^ {0,3}(`+|~+)[\t ]*$/.test(line)
    )
      open = undefined;
  }
  return open;
}

/** Appends an embed for each saved image the reply does not already show. */
export function appendGeneratedImageEmbeds(
  text: string,
  savedPaths: Iterable<string>,
): string {
  const missing = [...new Set(savedPaths)].filter(
    (path) => !text.includes(path),
  );
  if (missing.length === 0) return text;
  const fence = unclosedFence(text);
  let result =
    fence === undefined
      ? text
      : `${text}${/[\r\n]$/.test(text) ? "" : "\n"}${fence}`;
  for (const path of missing) {
    result += `${result.length > 0 ? "\n\n" : ""}${imageEmbed(path)}`;
  }
  return result;
}
