import { useSyncExternalStore } from "react";

import { recifeDate } from "./datetime";

const minute = 60_000;
const hour = 60 * minute;
/** Recife keeps a fixed UTC−03:00 offset, as the API's business calendar does. */
const recifeOffset = -3 * hour;

export type Greeting = "Bom dia" | "Boa tarde" | "Boa noite";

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

/** `Bom dia` from 05:00, `Boa tarde` from 12:00 and `Boa noite` from 18:00 in Recife. */
export function greetingAt(now: number): Greeting {
  const hourInRecife = Math.floor(
    ((((now + recifeOffset) % (24 * hour)) + 24 * hour) % (24 * hour)) / hour,
  );
  if (hourInRecife >= 5 && hourInRecife < 12) return "Bom dia";
  if (hourInRecife >= 12 && hourInRecife < 18) return "Boa tarde";
  return "Boa noite";
}

function greetingNow() {
  return greetingAt(Date.now());
}

/** The greeting for the hour in Recife, renewed when the hour changes it. */
export function useRecifeGreeting(): Greeting {
  return useSyncExternalStore(subscribeToMinutes, greetingNow);
}
