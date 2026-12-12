import { type RefObject, useMemo } from "react"
import type { ComposerHandle } from "./ComposerHandle"

/**
 * A composer handle that forwards to whichever composer is mounted, and does
 * nothing while none is (such as for a harness's own subagent).
 */
export function useComposerBridge(
  composer: RefObject<ComposerHandle | null>
): ComposerHandle {
  return useMemo(
    () => ({
      setText: (text) => composer.current?.setText(text),
      insertText: (text) => composer.current?.insertText(text),
      focus: () => composer.current?.focus(),
      addFiles: (files) => composer.current?.addFiles(files),
      submit: () => composer.current?.submit(),
    }),
    [composer]
  )
}
