import { exchangeBootstrapToken } from "@mp-lb/simplcode-core"
import type { DesktopBridge } from "../DesktopBridge"

/**
 * Stands in for the desktop preload when the renderer runs in a plain browser
 * during development: it talks to the server Zap runs (`server` service) and
 * signs in with the shared dev token. Updates, window buttons and opening
 * folders do nothing.
 */
export const createBrowserDevBridge = (input: {
  httpBaseUrl: string
  devAuthToken: string
}): DesktopBridge => {
  let bearerToken: Promise<string> | undefined

  return {
    build: { kind: "dev", instance: "browser", branch: null },
    server: {
      httpBaseUrl: input.httpBaseUrl,
      bearerToken: () => {
        bearerToken ??= exchangeBootstrapToken(
          input.httpBaseUrl,
          input.devAuthToken,
          "Simplcode browser dev"
        ).catch((error: unknown) => {
          bearerToken = undefined
          throw error
        })

        return bearerToken
      },
    },
    updater: {
      check: async () => undefined,
      download: async () => undefined,
      install: async () => undefined,
      getVersion: async () => "dev",
      getStatus: async () => null,
      onStatus: () => () => undefined,
    },
    folders: { open: async () => false, pick: async () => null },
    titleBar: { setColors: () => undefined },
  }
}
