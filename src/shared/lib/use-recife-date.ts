import { useSyncExternalStore } from "react";

import { recifeDate } from "./datetime";

const minute = 60_000;

// Recife's midnight falls on a full minute. Looking at every one, instead of
// waiting the whole day, also notices that the computer slept past midnight.
function subscribeToMinutes(notify: () => void) {
  let timer: number;
  function schedule() {
    timer = window.setTimeout(
      () => {
        notify();
        schedule();
      },
      minute - (Date.now() % minute),
    );
  }
  schedule();
  return () => window.clearTimeout(timer);
}

function today() {
  return recifeDate(Date.now());
}

/** Today in Recife as `YYYY-MM-DD`, renewed by itself at midnight there. */
export function useRecifeDate(): string {
  return useSyncExternalStore(subscribeToMinutes, today);
}
