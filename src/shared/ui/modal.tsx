import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";

import { Icon } from "./icon";

type ModalProps = {
  title: string;
  open: boolean;
  /** Called once the window has closed, by Escape, `Fechar` or the backdrop. */
  onClose: () => void;
  /** The card the window grows from and returns to. */
  origin?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

const MOTION_MS = 240;

/**
 * Moves the window between its card and its place, with the Web Animations
 * API because the card's position is known only at run time. Nothing moves
 * when the person prefers reduced motion or the browser cannot animate.
 */
function playMotion(
  dialog: HTMLDialogElement,
  origin: HTMLElement | null | undefined,
  direction: "open" | "close",
): Animation | undefined {
  if (!origin || typeof dialog.animate !== "function") return undefined;
  if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches)
    return undefined;
  const from = origin.getBoundingClientRect();
  const to = dialog.getBoundingClientRect();
  const card: Keyframe = {
    transform:
      to.width && to.height
        ? `translate(${from.left + from.width / 2 - (to.left + to.width / 2)}px, ${
            from.top + from.height / 2 - (to.top + to.height / 2)
          }px) scale(${from.width / to.width}, ${from.height / to.height})`
        : "scale(0.9)",
    opacity: 0,
  };
  const place: Keyframe = { transform: "none", opacity: 1 };
  return dialog.animate(direction === "open" ? [card, place] : [place, card], {
    duration: MOTION_MS,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  });
}

/**
 * A modal window on the native dialog: the page behind is inert, Escape
 * closes it, and the focus returns to the control that opened it.
 */
export function Modal({ title, open, onClose, origin, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  const titleId = useId();

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.showModal();
      playMotion(element, origin?.current, "open");
    } else if (!open && element.open) {
      element.close();
    }
  }, [open, origin]);

  function requestClose() {
    const element = dialog.current;
    if (!element || closing.current) return;
    closing.current = true;
    const finish = () => {
      closing.current = false;
      element.close();
    };
    const motion = playMotion(element, origin?.current, "close");
    if (motion) void motion.finished.then(finish, finish);
    else finish();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="ui-modal bg-surface-raised text-ink border-line rounded-lg border p-0"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={() => {
        onClose();
        opener.current?.focus();
      }}
      onClick={(event) => {
        // The window's content fills the dialog, so only the backdrop is left.
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {open ? (
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <h2
              id={titleId}
              className="font-display text-ink text-xl leading-tight font-bold break-words"
            >
              {title}
            </h2>
            <button
              type="button"
              aria-label="Fechar"
              className="ui-interactive ui-modal-close border-line-forte text-ink hover:bg-surface-alt grid shrink-0 place-items-center rounded-full border"
              onClick={requestClose}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
