import { loaderGridSize } from "./loaderGrid"

/** The grid's edge dots, clockwise from the top left corner. */
export function perimeterIndexes(): number[] {
  const last = loaderGridSize - 1
  const at = (row: number, col: number) => row * loaderGridSize + col
  const edge: number[] = []

  for (let col = 0; col < last; col++) edge.push(at(0, col))
  for (let row = 0; row < last; row++) edge.push(at(row, last))
  for (let col = last; col > 0; col--) edge.push(at(last, col))
  for (let row = last; row > 0; row--) edge.push(at(row, 0))

  return edge
}
