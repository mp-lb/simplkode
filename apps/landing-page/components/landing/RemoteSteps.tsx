const steps = [
  {
    title: "Sign in",
    body: "Create a MAP Lab account and sign in with it in the desktop app and on your phone.",
  },
  {
    title: "Turn it on",
    body: "Switch on remote kontrol from the toolbar. It shows your phone's address and a QR code.",
  },
  {
    title: "Pair once",
    body: "Enter the six-digit PIN from the desktop app on each new phone. After that it just connects.",
  },
]

export function RemoteSteps() {
  return (
    <ol className="grid gap-px border border-border bg-border sm:grid-cols-3">
      {steps.map(({ title, body }, index) => (
        <li key={title} className="bg-card p-6 sm:p-7">
          <span className="font-mono text-[11px] text-muted-foreground">
            0{index + 1}
          </span>
          <h3 className="mt-3 text-[17px] font-medium">{title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
            {body}
          </p>
        </li>
      ))}
    </ol>
  )
}
