import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SHORT_SEARCH_HINT,
  SHORT_SEARCH_HINT_DELAY_MS,
  useShortSearchHint,
} from "./use-short-search-hint";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function renderHint(initial = "") {
  return renderHook(({ value }) => useShortSearchHint(value), {
    initialProps: { value: initial },
  });
}

describe("useShortSearchHint", () => {
  it("names the hint and waits 600 ms", () => {
    expect(SHORT_SEARCH_HINT).toBe("Digite ao menos 2 caracteres para buscar.");
    expect(SHORT_SEARCH_HINT_DELAY_MS).toBe(600);
  });

  it("never shows the hint for an empty field", () => {
    const { result, rerender } = renderHint();
    expect(result.current).toBe(false);
    rerender({ value: "   " });
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(false);
  });

  it("shows the hint only after one character stays for 600 ms", () => {
    const { result, rerender } = renderHint();

    rerender({ value: " a " });
    act(() => vi.advanceTimersByTime(599));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });

  it("hides the hint at once for a second character or an emptied field", () => {
    const { result, rerender } = renderHint();
    rerender({ value: "a" });
    act(() => vi.advanceTimersByTime(600));
    expect(result.current).toBe(true);

    rerender({ value: "ab" });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(600));
    expect(result.current).toBe(false);

    rerender({ value: "a" });
    act(() => vi.advanceTimersByTime(600));
    expect(result.current).toBe(true);
    rerender({ value: "" });
    expect(result.current).toBe(false);
  });

  it("does not flash while the person keeps typing", () => {
    const { result, rerender } = renderHint();
    rerender({ value: "a" });
    act(() => vi.advanceTimersByTime(300));
    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe(false);
  });

  it("shows the hint at once for a single character already there on mount", () => {
    expect(renderHint("a").result.current).toBe(true);
  });
});
