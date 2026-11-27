/** Sends a file's bytes to a signed upload URL from the local server. */
export async function uploadBytes(input: {
  url: string
  file: File
  mimeType: string
  signal: AbortSignal
}) {
  const response = await fetch(input.url, {
    method: "POST",
    headers: { "Content-Type": input.mimeType },
    body: input.file,
    signal: input.signal,
  })

  if (!response.ok) throw new Error(`Upload rejected (${response.status})`)
}
