import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  greetingAt,
  useRecifeDate,
  useRecifeGreeting,
} from "./use-recife-date";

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

it.each([
  ["04:59", "Boa noite"],
  ["05:00", "Bom dia"],
  ["11:59", "Bom dia"],
  ["12:00", "Boa tarde"],
  ["17:59", "Boa tarde"],
  ["18:00", "Boa noite"],
  ["23:59", "Boa noite"],
  ["00:00", "Boa noite"],
])("greets at %s in Recife with %s", (time, greeting) => {
  expect(greetingAt(Date.parse(`2026-12-07T${time}:00-03:00`))).toBe(greeting);
});

it("greets by the hour in Recife, whatever the browser's time zone", () => {
  vi.stubEnv("TZ", "Asia/Tokyo");
  try {
    expect(greetingAt(Date.parse("2026-12-07T09:30:00-03:00"))).toBe("Bom dia");
  } finally {
    vi.unstubAllEnvs();
  }
});

it("renews the greeting when the hour changes it", () => {
  vi.setSystemTime(new Date("2026-12-07T11:58:30-03:00"));
  const { result, unmount } = renderHook(() => useRecifeGreeting());
  expect(result.current).toBe("Bom dia");

  act(() => vi.advanceTimersByTime(60_000));
  expect(result.current).toBe("Bom dia");
  act(() => vi.advanceTimersByTime(30_000));
  expect(result.current).toBe("Boa tarde");

  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
