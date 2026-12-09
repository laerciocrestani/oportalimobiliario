export function layersBottomToTop<T extends { number: number }>(floors: T[]): T[] {
  return [...floors].toSorted((left, right) => left.number - right.number)
}
