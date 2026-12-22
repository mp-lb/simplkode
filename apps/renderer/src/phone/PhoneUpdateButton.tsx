import { CircleArrowUp } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

// Vite fingerprints both entry assets. A style-only release can leave the
// script unchanged. Ignore non-app responses such as captive portals.
function phoneBuild(page: Document) {
  const script = page.head
    .querySelector('script[type="module"][src]')
    ?.getAttribute("src")

  const style = page.head
    .querySelector('link[rel="stylesheet"]')
    ?.getAttribute("href")

  return script?.startsWith("./assets/phone-") &&
    style?.startsWith("./assets/phone-")
    ? script + style
    : null
}

export function PhoneUpdateButton() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const running = phoneBuild(document)
    if (!running) return

    let request: AbortController | undefined

    async function check() {
      if (document.hidden) return
      request?.abort()
      const controller = new AbortController()
      request = controller

      try {
        const response = await fetch("/", {
          cache: "no-store",
          signal: controller.signal,
        })

        if (!response.ok || response.redirected) return

        const page = new DOMParser().parseFromString(
          await response.text(),
          "text/html"
        )

        const latest = phoneBuild(page)
        if (latest && !controller.signal.aborted) setReady(latest !== running)
      } catch {
        // A suspended or offline phone will check again on resume or reconnect.
      }
    }

    void check()
    const timer = window.setInterval(check, 5 * 60_000)
    document.addEventListener("visibilitychange", check)
    window.addEventListener("online", check)
    window.addEventListener("pageshow", check)

    return () => {
      request?.abort()
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", check)
      window.removeEventListener("online", check)
      window.removeEventListener("pageshow", check)
    }
  }, [])

  if (!ready) return null

  return (
    <div className="flex shrink-0 justify-end border-b px-4 py-1">
      <Button size="sm" onClick={() => window.location.reload()}>
        <CircleArrowUp />
        Restart to update
      </Button>
    </div>
  )
}
