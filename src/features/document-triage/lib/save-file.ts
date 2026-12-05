// Firefox and Safari may still be reading the file a moment after the click;
// releasing the link on the next turn can cut the download short.
const RELEASE_DELAY_MS = 10_000;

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
    setTimeout(() => URL.revokeObjectURL(url), RELEASE_DELAY_MS);
  }
}
