const counts = new Intl.NumberFormat("pt-BR");

/** A whole count with Brazilian thousands separators (15.359). */
export function formatCount(value: number): string {
  return counts.format(value);
}

/** "1 linha", "120 linhas". */
export function formatLines(value: number): string {
  return `${formatCount(value)} ${value === 1 ? "linha" : "linhas"}`;
}
