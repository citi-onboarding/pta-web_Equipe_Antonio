const MAX_BYTES = 10 * 1024 * 1024;

function isPdf(file: File) {
  if (file.type === "application/pdf") return true;
  return file.type === "" && file.name.toLowerCase().endsWith(".pdf");
}

/** Why the file cannot be sent, or null. The server checks again. */
export function validateUpload(file: File | undefined): string | null {
  if (!file || !isPdf(file)) return "Escolha um arquivo PDF.";
  if (file.size === 0) return "O arquivo está vazio.";
  if (file.size > MAX_BYTES) return "O arquivo passa de 10 MB.";
  return null;
}
