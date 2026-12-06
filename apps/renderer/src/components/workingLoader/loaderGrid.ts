/** The loader is a square of dots, this many on each side. */
export const loaderGridSize = 4

/** Frames in one step; every mode fills a step exactly, so switches land cleanly. */
export const loaderStepFrames = 12

/** How long each frame shows. */
export const loaderFrameMs = 100

/** Brightness of a dot: off, trailing, or lit. */
export const loaderLevels = { off: 0.15, trail: 0.45, lit: 1 } as const
