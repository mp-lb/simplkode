/** Sends a file's bytes to a signed upload URL from the local server. */
export async function uploadBytes(input: { url: string; file: File }) {
  const response = await fetch(input.url, {
    method: "POST",
    headers: {
      "Content-Type": input.file.type || "application/octet-stream",
    },
    body: input.file,
  })

  if (!response.ok) throw new Error(`Upload rejected (${response.status})`)
}
