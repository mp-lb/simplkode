import type { QuickChatModelChoice } from "@mp-lb/simplcode-app"
import { useAtomValue } from "jotai"
import { useMemo, useState } from "react"
import { useQuickChatProviders } from "../data/useQuickChatProviders"
import { lastQuickChatModelAtom } from "./lastQuickChatModelAtom"
import { pickQuickChatModel } from "./pickQuickChatModel"
import { toQuickChatModelOptions } from "./toQuickChatModelOptions"

/**
 * The models on offer and the one the next question asks: the one picked
 * here, else the chat's own, else the last one asked anywhere, as long as
 * it's still offered.
 */
export function useQuickChatModel(chatModel: QuickChatModelChoice | null) {
  const providers = useQuickChatProviders()
  const lastModel = useAtomValue(lastQuickChatModelAtom)
  const [picked, setPicked] = useState<QuickChatModelChoice | null>(null)

  const options = useMemo(() => toQuickChatModelOptions(providers), [providers])
  const model = pickQuickChatModel(options, [picked, chatModel, lastModel])

  return {
    providers,
    options,
    model,
    setModel: setPicked,
  }
}
