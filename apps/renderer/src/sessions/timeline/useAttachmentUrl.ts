import { useAtomValue } from "@effect/atom-react"
import { resolveAssetUrl } from "@mp-lb/simplcode-client-runtime/state/assets"
import type { EnvironmentId } from "@mp-lb/simplcode-contracts"
import { AsyncResult } from "effect/reactivity"
import { useEnvironmentHttpBaseUrl } from "~/state/environments"
import { assetEnvironment } from "~/state/assets"

/** A signed URL for a sent attachment, minted by the local server. */
export function useAttachmentUrl(
  environmentId: EnvironmentId,
  attachmentId: string
) {
  const httpBaseUrl = useEnvironmentHttpBaseUrl(environmentId)
  const result = useAtomValue(
    assetEnvironment.createUrl({
      environmentId,
      input: { resource: { _tag: "attachment", attachmentId } },
    })
  )

  if (!httpBaseUrl || !AsyncResult.isSuccess(result)) return null

  return resolveAssetUrl(httpBaseUrl, result.value.relativeUrl)
}
