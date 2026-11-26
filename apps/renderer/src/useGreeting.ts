import { useCallback, useEffect, useState } from "react"
import { getDesktop } from "./getDesktop"

type GreetingState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; message: string }

/** Asks the Electron main process for a greeting over IPC. */
export const useGreeting = (name: string) => {
  const [state, setState] = useState<GreetingState>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const desktop = getDesktop()

    const request = desktop
      ? desktop.greet(name)
      : Promise.reject(new Error("Open Simplcode in the desktop app."))

    request.then(
      (greeting) => {
        if (active) setState({ status: "success", message: greeting.message })
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "Request failed.",
          })
        }
      }
    )

    return () => {
      active = false
    }
  }, [name, attempt])

  const retry = useCallback(() => {
    setState({ status: "loading" })
    setAttempt((value) => value + 1)
  }, [])

  return { ...state, retry }
}
