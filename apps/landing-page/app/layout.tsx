import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"

import "./globals.css"
import { cn } from "@/lib/utils"

const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: "simplkode · The quiet console for coding agents",
  description:
    "One desktop console for Claude Code, OpenCode and Antigravity. It tells you which agent needs your attention, and keeps the rest quiet.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "antialiased scheme-dark",
        fontSans.variable,
        fontMono.variable,
        "font-sans"
      )}
    >
      <body>{children}</body>
    </html>
  )
}
