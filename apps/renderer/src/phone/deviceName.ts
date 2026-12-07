const devices: ReadonlyArray<readonly [RegExp, string]> = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Macintosh/, "Mac"],
  [/Windows/, "Windows"],
  [/Linux/, "Linux"],
]

// Order matters: Edge and Chrome also say Safari, and Edge also says Chrome.
const browsers: ReadonlyArray<readonly [RegExp, string]> = [
  [/Edg\//, "Edge"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
]

/** How this phone appears in the computer's paired phones: "iPhone, Safari". */
export const deviceName = (userAgent: string) => {
  const device = devices.find(([pattern]) => pattern.test(userAgent))?.[1]
  const browser = browsers.find(([pattern]) => pattern.test(userAgent))?.[1]

  return [device ?? "Phone", browser].filter(Boolean).join(", ")
}
