import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, RefObject } from "react";

/** A desktop mouse or pen on a screen wide enough for the side menu. */
export const PEEK_POINTER =
  "(hover: hover) and (pointer: fine) and (min-width: 48rem)";
/** How far from the menu's edge the pointer opens it, in CSS pixels. */
export const PEEK_REACH = 48;
/** The open menu's width, as in globals.css (--portal-sidebar-open). */
export const PEEK_WIDTH = 232;
/** How long the pointer may stay away before the menu slides back. */
export const PEEK_LEAVE_DELAY = 300;

/**
 * Opens the unpinned menu over the content while the pointer is near its
 * edge or over it, or while the keyboard focus is inside it. Escape, or
 * unpinning, puts it away until the pointer has left and come back.
 */
export function useSidebarPeek(
  aside: RefObject<HTMLElement | null>,
  pinned: boolean,
) {
  const [pointerPeek, setPointerPeekState] = useState(false);
  const pointerPeekNow = useRef(false);
  const [focusPeek, setFocusPeek] = useState(false);
  const pointerArmed = useRef(true);
  const ignoreNextFocus = useRef(false);
  const leaveTimer = useRef<number | undefined>(undefined);
  const peeking = !pinned && (pointerPeek || focusPeek);

  const setPointerPeek = useCallback((value: boolean) => {
    pointerPeekNow.current = value;
    setPointerPeekState(value);
  }, []);

  const cancelLeave = useCallback(() => {
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = undefined;
  }, []);

  const putAway = useCallback(() => {
    cancelLeave();
    pointerArmed.current = false;
    setPointerPeek(false);
    setFocusPeek(false);
  }, [cancelLeave, setPointerPeek]);

  useEffect(() => {
    if (pinned) return;
    const finePointer = window.matchMedia(PEEK_POINTER);

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === "touch" || !finePointer.matches) return;
      const box = aside.current?.getBoundingClientRect();
      if (!box) return;
      const { clientX: x, clientY: y } = event;
      const beside = y >= box.top && y <= box.bottom;
      const near = beside && x <= box.left + PEEK_REACH;
      const over = beside && x <= box.left + PEEK_WIDTH;

      if (near || (over && pointerPeekNow.current)) {
        cancelLeave();
        if (pointerArmed.current) setPointerPeek(true);
        return;
      }
      pointerArmed.current = true;
      if (!pointerPeekNow.current || leaveTimer.current !== undefined) return;
      leaveTimer.current = window.setTimeout(() => {
        leaveTimer.current = undefined;
        setPointerPeek(false);
      }, PEEK_LEAVE_DELAY);
    }

    document.addEventListener("pointermove", onPointerMove);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      cancelLeave();
    };
  }, [aside, pinned, cancelLeave, setPointerPeek]);

  useEffect(() => {
    if (!peeking) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const element = aside.current;
      const control = element?.querySelector("button");
      if (control && element?.contains(document.activeElement)) {
        ignoreNextFocus.current = true;
        control.focus();
      }
      putAway();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [aside, peeking, putAway]);

  return {
    peeking,
    putAway,
    handlers: {
      // A press focuses what it presses; only the keyboard's focus opens.
      onPointerDown() {
        ignoreNextFocus.current = true;
      },
      onFocus() {
        if (ignoreNextFocus.current) {
          ignoreNextFocus.current = false;
          return;
        }
        setFocusPeek(true);
      },
      onBlur(event: FocusEvent<HTMLElement>) {
        ignoreNextFocus.current = false;
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocusPeek(false);
      },
    },
  };
}
