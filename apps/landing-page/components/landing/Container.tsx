import { cn } from "@/lib/utils"

/** The page's content column, shared by every section. */
export function Container({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-8", className)}
      {...props}
    />
  )
}
