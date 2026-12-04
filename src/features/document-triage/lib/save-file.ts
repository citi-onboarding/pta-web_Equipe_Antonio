/** Saves a file through a temporary link, without opening it. */
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;

  try {
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // Released on the next turn, after the browser has started the download.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
