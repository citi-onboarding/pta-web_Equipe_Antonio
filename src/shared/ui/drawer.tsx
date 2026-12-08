import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

type DrawerProps = {
  title: string;
  openLabel: string;
  closeLabel: string;
  closeWhenMatches?: string;
  children: ReactNode;
};

export function Drawer({
  title,
  openLabel,
  closeLabel,
  closeWhenMatches,
  children,
}: DrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!closeWhenMatches) {
      return;
    }

    const query = window.matchMedia(closeWhenMatches);
    function closeOnMatch() {
      if (query.matches) {
        dialog.current?.close();
      }
    }

    query.addEventListener("change", closeOnMatch);
    return () => query.removeEventListener("change", closeOnMatch);
  }, [closeWhenMatches]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={openLabel}
        className="border-line-forte font-display rounded-md border px-3 py-2 text-sm font-semibold"
        onClick={() => dialog.current?.showModal()}
      >
        {title}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.target instanceof Element && event.target.closest("a[href]"))
          ) {
            event.currentTarget.close();
          }
        }}
        className="ui-drawer bg-surface text-ink border-line fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r p-0 backdrop:bg-black/50"
      >
        <div className="flex h-full flex-col overflow-y-auto">
          <div className="border-line relative z-10 mb-4 flex items-center justify-between gap-4 border-b p-4">
            <h2 id={titleId} className="font-display text-lg font-bold">
              {title}
            </h2>
            <form method="dialog">
              <button
                type="submit"
                aria-label={closeLabel}
                className="border-line-forte font-display rounded-md border px-3 py-2 text-sm font-semibold"
              >
                {closeLabel}
              </button>
            </form>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
