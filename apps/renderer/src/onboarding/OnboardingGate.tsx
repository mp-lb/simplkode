import { useAtom } from "jotai"
import { type ReactNode, useEffect } from "react"
import { useSessionsData } from "../sessions/data/useSessionsData"
import { OnboardingPage } from "./OnboardingPage"
import { onboardedAtom } from "./onboardedAtom"

/**
 * Shows onboarding in place of the app the first time it opens, and
 * whenever it's asked for again. Someone who already has chats or repos
 * (from before onboarding existed) counts as onboarded.
 */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const [onboarded, setOnboarded] = useAtom(onboardedAtom)
  const { sessions, repos } = useSessionsData()
  const hasData = (sessions?.length ?? 0) > 0 || (repos?.length ?? 0) > 0

  // Decided once, so adding repos during onboarding doesn't end it.
  useEffect(() => {
    if (onboarded === null) setOnboarded(hasData)
  }, [onboarded, hasData, setOnboarded])

  if (onboarded ?? hasData) return <>{children}</>

  return <OnboardingPage onFinish={() => setOnboarded(true)} />
}
