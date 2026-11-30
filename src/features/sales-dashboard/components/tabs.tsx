import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

export type TabItem<TId extends string> = { id: TId; label: string };

function tabId(prefix: string, id: string) {
  return `${prefix}-tab-${id}`;
}

function panelId(prefix: string, id: string) {
  return `${prefix}-panel-${id}`;
}

/** Tabs with automatic activation: arrows, Home, and End select and focus. */
export function Tabs<TId extends string>({
  label,
  idPrefix,
  tabs,
  selected,
  onSelect,
}: {
  label: string;
  idPrefix: string;
  tabs: readonly TabItem<TId>[];
  selected: TId;
  onSelect: (id: TId) => void;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function moveTo(index: number) {
    const target = (index + tabs.length) % tabs.length;
    onSelect(tabs[target].id);
    buttons.current[target]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent, index: number) {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      moveTo(moves[event.key]);
    }
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-2 border-b border-current/20"
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.id === selected;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, tab.id)}
            aria-selected={isSelected}
            aria-controls={panelId(idPrefix, tab.id)}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`font-display -mb-px border-b-2 px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
              isSelected
                ? "border-current"
                : "text-ink-muted border-transparent"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Always rendered, so every tab's `aria-controls` names an element; the
 * panels of the other tabs are `hidden` and render no content.
 */
export function TabPanel({
  idPrefix,
  id,
  selected,
  children,
}: {
  idPrefix: string;
  id: string;
  selected: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(idPrefix, id)}
      aria-labelledby={tabId(idPrefix, id)}
      hidden={!selected}
      tabIndex={selected ? 0 : -1}
      className="mt-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
    >
      {selected ? children : null}
    </div>
  );
}
