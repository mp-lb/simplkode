import type { HighlighterCore } from "shiki/core";

// Modified from T3 Code: highlights with Shiki itself, on its JavaScript regex
// engine, rather than through @pierre/diffs' WASM lexers. Shiki and each
// language's grammar load on first use, so the feed's bundle doesn't carry
// them. Both themes go into the HTML as CSS variables, so switching
// appearance needs no new highlight (see t3like/feed.css).

/** Highlights code in one language as HTML. */
export type HighlightCode = (code: string) => string;

const THEMES = { light: "github-light", dark: "github-dark" } as const;

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
    import("shiki/themes/github-light.mjs"),
    import("shiki/themes/github-dark.mjs"),
  ]).then(([{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark]) =>
    createHighlighterCore({
      themes: [light.default, dark.default],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    }),
  );
  return highlighterPromise;
}

async function loadLanguage(highlighter: HighlighterCore, language: string): Promise<string> {
  if (language === "text") return language;
  const { bundledLanguages } = await import("shiki/langs");
  const grammar = bundledLanguages[language as keyof typeof bundledLanguages];
  if (!grammar) return "text";
  await highlighter.loadLanguage(grammar);
  return language;
}

const highlighterPromiseCache = new Map<string, Promise<HighlightCode>>();

export function getSyntaxHighlighterPromise(language: string): Promise<HighlightCode> {
  const cached = highlighterPromiseCache.get(language);
  if (cached) return cached;

  const promise = getHighlighter()
    .then(async (highlighter) => {
      const lang = await loadLanguage(highlighter, language).catch(() => "text");
      return (code: string) =>
        highlighter.codeToHtml(code, { lang, themes: THEMES, defaultColor: false });
    })
    .catch((error) => {
      highlighterPromiseCache.delete(language);
      throw error;
    });
  highlighterPromiseCache.set(language, promise);
  return promise;
}
