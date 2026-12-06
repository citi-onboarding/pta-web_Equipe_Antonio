// The customer search lives only in the state of the tab's history entry:
// never in the address, a copied link or browser storage, and it goes away
// when the tab is closed.

export const MAX_CUSTOMER_SEARCH_LENGTH = 100;

const SEARCH_KEY = "customerSearch";
const TYPED_KEY = "typedInField";

export type CustomerSearchState = {
  customerSearch: string;
  typedInField?: true;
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

/** History state that brings a search back, or none for an empty one. */
export function customerSearchState(
  text: string,
): CustomerSearchState | undefined {
  return text ? { [SEARCH_KEY]: text } : undefined;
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
