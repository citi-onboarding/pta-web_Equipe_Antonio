// The customer search lives only in the state of the tab's history entry:
// never in the address, a copied link or browser storage, and it goes away
// when the tab is closed.

export const MAX_CUSTOMER_SEARCH_LENGTH = 100;

const SEARCH_KEY = "customerSearch";
const TYPED_KEY = "typedInField";

const SCROLL_KEY = "scrollY";
const OPENED_KEY = "openedCode";
const MAX_CODE_LENGTH = 100;

export type CustomerSearchState = {
  customerSearch: string;
  typedInField?: true;
  scrollY?: number;
  openedCode?: string;
};

/** Where the list was when a record was opened from it. */
export type CustomerListReturn = {
  scrollY: number | null;
  openedCode: string | null;
};

function field(state: unknown, key: string): unknown {
  return typeof state === "object" && state !== null
    ? (state as Record<string, unknown>)[key]
    : undefined;
}

/** The search kept in a history entry, or an empty text. */
export function customerSearchFromState(state: unknown): string {
  const value = field(state, SEARCH_KEY);
  return typeof value === "string"
    ? value.slice(0, MAX_CUSTOMER_SEARCH_LENGTH)
    : "";
}

/** The list position kept in a history entry, or none. */
export function customerListReturnFromState(
  state: unknown,
): CustomerListReturn | null {
  const scrollY = field(state, SCROLL_KEY);
  const openedCode = field(state, OPENED_KEY);
  const position =
    typeof scrollY === "number" && Number.isFinite(scrollY) && scrollY >= 0
      ? scrollY
      : null;
  const code =
    typeof openedCode === "string" &&
    openedCode.length > 0 &&
    openedCode.length <= MAX_CODE_LENGTH
      ? openedCode
      : null;
  return position === null && code === null
    ? null
    : { scrollY: position, openedCode: code };
}

/**
 * History state that brings a search back, with the list position when one
 * is known, or none for an empty search.
 */
export function customerSearchState(
  text: string,
  position: CustomerListReturn | null = null,
): CustomerSearchState | undefined {
  if (!text) return undefined;
  const state: CustomerSearchState = { [SEARCH_KEY]: text };
  if (position?.scrollY != null) state.scrollY = position.scrollY;
  if (position?.openedCode != null) state.openedCode = position.openedCode;
  return state;
}

/** History state the field writes while the person types. */
export function typedCustomerSearchState(
  text: string,
): CustomerSearchState | undefined {
  return text ? { [SEARCH_KEY]: text, [TYPED_KEY]: true } : undefined;
}

/** Whether the history entry was written by the field itself. */
export function wasTypedInField(state: unknown): boolean {
  return field(state, TYPED_KEY) === true;
}
