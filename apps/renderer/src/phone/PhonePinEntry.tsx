import { LockKeyhole } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { PhoneRemote } from "./PhoneRemote"
import { pinProblemText } from "./pinProblemText"
import { useRemoteStatus } from "./useRemoteStatus"

/**
 * Pairing, once per phone: the PIN from Remote control on the computer,
 * which sets up end-to-end encryption between them.
 */
export function PhonePinEntry({ remote }: { remote: PhoneRemote }) {
  const status = useRemoteStatus(remote)
  const [pin, setPin] = useState("")
  const pairing = status === "pairing"
  const problem = pairing ? null : remote.pinProblem()

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <LockKeyhole className="size-6 text-primary" />
      <h1 className="text-lg font-medium">Pair with your computer</h1>
      <p className="text-sm text-muted-foreground">
        Enter the PIN shown in Remote control in simplkode on your computer. You
        only need it once. After that, everything between this phone and your
        computer is end-to-end encrypted.
      </p>
      <form
        className="flex w-full max-w-60 flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (remote.pair(pin)) setPin("")
        }}
      >
        <Input
          aria-label="PIN"
          autoComplete="one-time-code"
          autoFocus
          className="text-center font-mono text-xl tracking-widest"
          inputMode="numeric"
          maxLength={6}
          pattern="\d{6}"
          placeholder="000000"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
        />
        <Button type="submit" disabled={pin.length !== 6 || pairing}>
          {pairing ? "Pairing…" : "Pair"}
        </Button>
      </form>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {pinProblemText[problem]}
        </p>
      ) : null}
    </main>
  )
}
