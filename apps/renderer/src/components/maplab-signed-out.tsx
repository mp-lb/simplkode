import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { MapLabSignInButton } from "./maplab-sign-in-button"

type MapLabSignedOutProps = {
  /** The product's name, as the page's heading. */
  product: ReactNode
  /** The product's mark or icon. */
  icon?: ReactNode
  /** One line on what signing in gives. */
  description?: ReactNode
  onSignIn: () => void
  className?: string
}

/** What a product shows when nobody's signed in. */
export function MapLabSignedOut({
  product,
  icon,
  description,
  onSignIn,
  className,
}: MapLabSignedOutProps) {
  return (
    <main
      className={cn(
        "grid min-h-screen place-items-center bg-background p-6 text-foreground",
        className
      )}
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
        {icon ? <div aria-hidden="true">{icon}</div> : null}
        <h1 className="text-lg font-semibold">{product}</h1>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
        <MapLabSignInButton className="mt-2" onClick={onSignIn} />
        <p className="text-xs text-muted-foreground">
          One MAP Lab account for all MAP Lab products.
        </p>
      </div>
    </main>
  )
}
