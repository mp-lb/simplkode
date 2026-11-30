/** The interface fonts; each `className` is styled in index.css. */
export const themeFonts = [
  { id: "inter", label: "Inter", className: "theme-font-inter" },
  {
    id: "ibm-plex-sans",
    label: "IBM Plex Sans",
    className: "theme-font-ibm-plex-sans",
  },
  { id: "figtree", label: "Figtree", className: "theme-font-figtree" },
  {
    id: "hanken-grotesk",
    label: "Hanken Grotesk",
    className: "theme-font-hanken-grotesk",
  },
  { id: "spectral", label: "Spectral", className: "theme-font-spectral" },
] as const

export type ThemeFont = (typeof themeFonts)[number]["id"]
