import { siteLinks } from "@/lib/siteLinks"

import { Container } from "./Container"

const footerLinks = [
  { label: "Providers", href: siteLinks.providers },
  { label: "Remote kontrol", href: siteLinks.remoteControl },
  { label: "Changelog", href: siteLinks.changelog },
  { label: "Privacy policy", href: siteLinks.privacyPolicy },
  { label: "Terms", href: siteLinks.terms },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <Container className="flex flex-wrap items-center justify-between gap-4 py-6 text-[15px] text-muted-foreground">
        <span>simplkode © {new Date().getFullYear()}</span>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          {footerLinks.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              className="transition-colors hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </nav>
      </Container>
    </footer>
  )
}
