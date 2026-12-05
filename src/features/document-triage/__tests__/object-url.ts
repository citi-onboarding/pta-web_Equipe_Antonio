import { vi } from "vitest";

/**
 * jsdom has no object URLs and cannot follow a download link. Records every
 * link clicked, as it was at the moment of the click.
 */
export function stubFileSaving() {
  const clicks: {
    download: string;
    href: string;
    target: string;
    anchor: HTMLAnchorElement;
  }[] = [];
  const createObjectURL = vi
    .fn<(blob: Blob) => string>()
    .mockReturnValue("blob:triage-file");
  const revokeObjectURL = vi.fn<(url: string) => void>();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({
        download: this.download,
        href: this.getAttribute("href") ?? "",
        target: this.target,
        anchor: this,
      });
    });

  return {
    clicks,
    click,
    createObjectURL,
    revokeObjectURL,
    restore() {
      click.mockRestore();
      Reflect.deleteProperty(URL, "createObjectURL");
      Reflect.deleteProperty(URL, "revokeObjectURL");
    },
  };
}
