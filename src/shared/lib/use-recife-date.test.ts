import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useRecifeDate } from "./use-recife-date";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("renews the date at midnight in Recife and not before", () => {
  vi.setSystemTime(new Date("2026-12-07T20:15:30-03:00"));
  const { result } = renderHook(() => useRecifeDate());
  expect(result.current).toBe("2026-12-07");

  act(() =>
    vi.advanceTimersByTime(Date.parse("2026-12-08T02:59:59.999Z") - Date.now()),
  );
  expect(result.current).toBe("2026-12-07");
  act(() => vi.advanceTimersByTime(1));
  expect(result.current).toBe("2026-12-08");

  act(() => vi.advanceTimersByTime(24 * 60 * 60_000));
  expect(result.current).toBe("2026-12-09");
});

it("leaves no timer behind", () => {
  const { unmount } = renderHook(() => useRecifeDate());
  expect(vi.getTimerCount()).toBe(1);

  unmount();

  expect(vi.getTimerCount()).toBe(0);
});
