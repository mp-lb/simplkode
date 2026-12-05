import { newPairing, pairingLink } from "@mp-lb/simplcode-remote-protocol"
import { afterEach, describe, expect, it } from "vitest"
import { forgetPairing } from "./forgetPairing"
import { storedPairing } from "./storedPairing"

const pairing = newPairing("ws://relay.test")
// The fragment a pairing link opens the page with.
const linkHash = new URL(pairingLink("http://phone.test/", pairing)).hash

const open = (url: string) => history.replaceState(null, "", url)

describe("storedPairing", () => {
  afterEach(() => {
    forgetPairing()
    open("/")
  })

  it("keeps a pairing from the link and drops the key from the address", () => {
    open(`/${linkHash}`)

    expect(storedPairing()).toEqual(pairing)
    expect(location.hash).toBe("")
  })

  it("uses the kept pairing when opened without a link", () => {
    open(`/${linkHash}`)
    storedPairing()
    open("/")

    expect(storedPairing()).toEqual(pairing)
  })

  it("has none once forgotten, or when what's kept isn't a pairing", () => {
    expect(storedPairing()).toBeNull()

    localStorage.setItem("simplcode-remote-pairing", "{not json")
    expect(storedPairing()).toBeNull()
  })
})
