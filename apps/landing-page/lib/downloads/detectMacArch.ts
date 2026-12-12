type UserAgentData = {
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>
}

const readGpuRenderer = (document: Document) => {
  const gl = document.createElement("canvas").getContext("webgl")
  if (!gl) return ""
  const info = gl.getExtension("WEBGL_debug_renderer_info")
  return String(
    gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""
  )
}

/**
 * Every Mac browser reports "Intel Mac OS X", so ask for the architecture
 * where the browser shares it (Chromium), else look at the GPU (Firefox, and
 * Safari where it isn't masked). Resolves undefined when it can't tell.
 */
export const detectMacArch = async (
  navigator: Navigator,
  document: Document
): Promise<"arm64" | "x64" | undefined> => {
  const userAgentData = (
    navigator as Navigator & { userAgentData?: UserAgentData }
  ).userAgentData

  const architecture = await userAgentData
    ?.getHighEntropyValues?.(["architecture"])
    .then((values) => values.architecture)
    .catch(() => undefined)

  if (architecture === "arm") return "arm64"
  if (architecture === "x86") return "x64"

  try {
    const renderer = readGpuRenderer(document)
    if (/Apple M\d/i.test(renderer)) return "arm64"
    if (/Intel|AMD|Radeon/i.test(renderer)) return "x64"
  } catch {
    // No WebGL.
  }

  return undefined
}
