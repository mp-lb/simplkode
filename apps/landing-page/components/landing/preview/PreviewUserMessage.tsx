export function PreviewUserMessage({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <p className="ml-auto max-w-[28rem] bg-secondary px-4 py-2.5">{children}</p>
  )
}
