import { useEffect, useState } from "react"

import { detectMacArch } from "@/lib/downloads/detectMacArch"

/** The Mac's chip, once the browser has said or shown which it is. */
export const useMacArch = () => {
  const [arch, setArch] = useState<"arm64" | "x64">()

  useEffect(() => {
    if (/Macintosh|Mac OS X/i.test(navigator.userAgent))
      void detectMacArch(navigator, document).then(setArch)
  }, [])

  return arch
}
