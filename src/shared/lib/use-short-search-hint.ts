import { useDebouncedValue } from "./use-debounced-value";

export const SHORT_SEARCH_HINT = "Digite ao menos 2 caracteres para buscar.";
export const SHORT_SEARCH_HINT_DELAY_MS = 600;

/**
 * Whether a search field should say that one character is not enough: only
 * when the trimmed text has exactly one character and the person stopped
 * typing for 600 ms. It hides at once when the text grows or is emptied.
 */
export function useShortSearchHint(value: string): boolean {
  const trimmed = value.trim();
  const settled = useDebouncedValue(trimmed, SHORT_SEARCH_HINT_DELAY_MS);
  return trimmed.length === 1 && settled === trimmed;
}
