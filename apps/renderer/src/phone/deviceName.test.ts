import { describe, expect, it } from "vitest"
import { deviceName } from "./deviceName"

describe("deviceName", () => {
  it("names the device and browser", () => {
    expect(
      deviceName(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
      )
    ).toBe("iPhone, Safari")

    expect(
      deviceName(
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36"
      )
    ).toBe("Android, Chrome")

    expect(deviceName("something else")).toBe("Phone")
  })
})
