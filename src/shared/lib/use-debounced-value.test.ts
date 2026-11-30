import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDebouncedValue } from "./use-debounced-value";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useDebouncedValue", () => {
  it("returns the initial value immediately", () => {
    const { result } = renderHook(() => useDebouncedValue("pitanga", 300));
    expect(result.current).toBe("pitanga");
  });

  it("waits the full 300 ms before exposing a changed value", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: "" } },
    );

    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("ab");
  });

  it("restarts the delay after each change and never exposes an abandoned value", () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: "" } },
    );

    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(150));
    rerender({ value: "abc" });
    act(() => vi.advanceTimersByTime(150));
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(149));
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("abc");
  });

  it("debounces generic values without changing their identity", () => {
    const initial = { search: "ab" };
    const next = { search: "abc" };
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: initial } },
    );

    rerender({ value: next });
    expect(result.current).toBe(initial);
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe(next);
  });

  it("cancels pending work when the consumer unmounts", () => {
    const { rerender, unmount } = renderHook(
      ({ value }) => useDebouncedValue(value, 300),
      { initialProps: { value: "" } },
    );

    rerender({ value: "ab" });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
