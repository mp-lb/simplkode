/** What the page says before it's been paired with a computer. */
export function PhoneUnpaired() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-lg font-medium">Simplcode</h1>
      <p className="text-sm text-muted-foreground">
        Open the pairing link from Simplcode on your computer (Settings, Remote
        control), or scan its QR code.
      </p>
    </main>
  )
}
