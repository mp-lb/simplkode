import { type FC, type SVGProps } from "react"

type Icon = FC<SVGProps<SVGSVGElement>>

/**
 * OpenCode's logo: its avatar's mark without the dark tile, drawn in the
 * text colour so it reads in both themes.
 */
export const OpenCodeIcon: Icon = (props) => (
  <svg {...props} viewBox="0 0 256 256" fill="currentColor">
    <path
      fillRule="evenodd"
      d="M25.6 0h204.8v256H25.6ZM76.8 51.2v153.6h102.4V51.2Z"
    />
    <rect x="76.8" y="102.4" width="102.4" height="102.4" opacity="0.35" />
  </svg>
)
