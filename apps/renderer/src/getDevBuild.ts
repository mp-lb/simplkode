import type { DevBuildInfo } from "@mp-lb/simplkode-core"
import { getDesktop } from "./getDesktop"

/** The dev build identity, or undefined in a release or a plain browser. */
export const getDevBuild = (): DevBuildInfo | undefined => {
  const build = getDesktop()?.build
  return build?.kind === "dev" ? build : undefined
}
