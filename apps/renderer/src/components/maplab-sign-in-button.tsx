import type * as React from "react"
import { Button } from "@/components/ui/button"

type MapLabSignInButtonProps = Omit<
  React.ComponentProps<typeof Button>,
  "children"
>

/** The one way into every MAP Lab product. Wire `onClick` to `signIn()` from `useMapLabAccount`. */
export function MapLabSignInButton(props: MapLabSignInButtonProps) {
  return (
    <Button type="button" {...props}>
      Sign in with MAP Lab
    </Button>
  )
}
