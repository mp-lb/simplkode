import Link from "next/link"

import { Button } from "@/components/ui/button"
import { siteLinks } from "@/lib/siteLinks"

import { Container } from "./Container"

const navLinks = [
  { label: "Providers", href: siteLinks.providers },
  { label: "Remote kontrol", href: siteLinks.remoteControl },
  { label: "Privacy", href: siteLinks.privacy },
  { label: "Changelog", href: siteLinks.changelog },
]

export function SiteHeader() {
  return (
    <header>
      <Container className="flex h-[74px] items-center justify-between gap-6">
        <Link href="/" className="text-[17px] font-semibold tracking-tight">
          simplkode
        </Link>
        <nav className="flex items-center gap-7 text-[15px]">
          {navLinks.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              {label}
            </a>
          ))}
          <Button
            asChild
            className="h-9 bg-foreground px-4 text-[15px] font-normal text-background hover:bg-foreground/85"
          >
            <a href={siteLinks.download}>Download</a>
          </Button>
        </nav>
      </Container>
    </header>
  )
}
