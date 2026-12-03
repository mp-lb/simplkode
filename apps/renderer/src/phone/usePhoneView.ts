import { useEffect, useState } from "react"

type PhoneView = "list" | "chat"

/**
 * Which of the phone's two screens shows: the chat list, or a chat. Opening a
 * chat adds a history entry, so the phone's own back gesture returns to the
 * list instead of leaving the page.
 */
export function usePhoneView() {
  const [view, setView] = useState<PhoneView>("list")

  useEffect(() => {
    const onPop = () => setView("list")
    window.addEventListener("popstate", onPop)

    return () => window.removeEventListener("popstate", onPop)
  }, [])

  return {
    view,
    showChat: () => {
      if (view === "chat") return
      history.pushState({ phoneView: "chat" }, "")
      setView("chat")
    },
    showList: () => history.back(),
  }
}
