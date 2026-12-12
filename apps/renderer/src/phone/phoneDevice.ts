import {
  type DeviceKeys,
  newDeviceKeys,
  validDeviceKeys,
} from "@mp-lb/simplkode-remote-protocol"

const key = "simplkode-device"

/** This phone in the fleet: its id, made once, and its keys. */
export type PhoneDevice = { readonly id: string; readonly keys: DeviceKeys }

const isDevice = (value: unknown): value is PhoneDevice => {
  const device = value as Partial<PhoneDevice> | null
  return (
    typeof device?.id === "string" &&
    typeof device.keys?.secret === "string" &&
    typeof device.keys.key === "string" &&
    validDeviceKeys(device.keys)
  )
}

/**
 * This phone's fleet identity, in local storage: made the first time it
 * signs in, and forgotten when it signs out, so signing in again is a new
 * device to the fleet.
 */
export const phoneDevice = {
  get: (): PhoneDevice => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "null")
      if (isDevice(stored)) return stored
    } catch {
      // Made again below.
    }

    const device: PhoneDevice = {
      id: crypto.randomUUID?.() ?? `phone-${Date.now()}-${Math.random()}`,
      keys: newDeviceKeys(),
    }

    localStorage.setItem(key, JSON.stringify(device))
    return device
  },
  forget: () => localStorage.removeItem(key),
}
