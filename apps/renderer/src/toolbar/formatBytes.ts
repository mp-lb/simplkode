const units = ["B", "KB", "MB", "GB", "TB"]

/** Bytes as a short size, such as `512 KB` or `4.2 GB` (1 KB is 1024 bytes). */
export function formatBytes(bytes: number): string {
  let value = bytes
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }

  const digits = unit === 0 || value >= 10 ? 0 : 1
  return `${value.toFixed(digits)} ${units[unit]}`
}
