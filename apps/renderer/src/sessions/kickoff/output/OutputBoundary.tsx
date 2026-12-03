import { Component, type ReactNode } from "react"

/**
 * Keeps a problem showing a command's output inside the output's box: it
 * shows a note instead, and the rest of the page carries on.
 */
export class OutputBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: unknown) {
    console.error("Could not show a command's output", error)
  }

  override render() {
    if (this.state.failed)
      return (
        <p className="px-3 py-2 text-xs text-muted-foreground">
          This step's output can't be shown.
        </p>
      )

    return this.props.children
  }
}
