/** A file that reports the given size without allocating it. */
export function fileOf(name: string, type: string, size: number) {
  const file = new File(["%PDF-1.4"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

export function orderPdf() {
  return fileOf("pedido.pdf", "application/pdf", 1_200_000);
}
