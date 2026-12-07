import { siteLinks } from "@/lib/siteLinks"

import { Container } from "./Container"

const footerLinks = [
  { label: "Docs", href: siteLinks.docs },
  { label: "GitHub", href: siteLinks.github },
  { label: "Privacy", href: siteLinks.privacy },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <Container className="flex flex-wrap items-center justify-between gap-4 py-6 text-[15px] text-muted-foreground">
        <span>simplkode © {new Date().getFullYear()}</span>
        <nav className="flex gap-6">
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
