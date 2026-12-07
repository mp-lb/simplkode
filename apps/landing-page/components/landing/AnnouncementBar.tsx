import { siteLinks } from "@/lib/siteLinks"

export function AnnouncementBar() {
  return (
    <div className="border-b border-border">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-center text-[13px] text-foreground/90">
        <span>Remote control: steer your agents from your phone.</span>
        <a
          href={siteLinks.remoteControl}
          className="border border-foreground/40 px-2 py-0.5 font-mono text-[11px] tracking-[0.12em] uppercase transition-colors hover:bg-foreground hover:text-background"
        >
          Learn more
        </a>
      </div>
    </div>
  )
}
