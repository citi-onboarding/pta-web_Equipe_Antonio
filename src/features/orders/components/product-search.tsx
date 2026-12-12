import { useId, useState } from "react";

import { formatCents } from "@/shared/lib/currency";
import {
  SHORT_SEARCH_HINT,
  useShortSearchHint,
} from "@/shared/lib/use-short-search-hint";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";

import type { Product } from "../types/order";

export function ProductSearch({
  search,
  onSearch,
  products,
  loading,
  failed,
  onRetry,
  onAdd,
  busy,
  locked,
  orderCodes,
  addedMessage,
}: {
  search: string;
  onSearch: (value: string) => void;
  products: Product[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onAdd: (product: Product, quantity: string) => void;
  /** A save is in progress: adds wait without looking unavailable. */
  busy: boolean;
  /** No add can be saved now. */
  locked: boolean;
  /** Product codes already in the confirmed draft. */
  orderCodes: readonly string[];
  /** Announces the last confirmed add, for example `Cabo adicionado ao pedido.` */
  addedMessage: string | null;
}) {
  const hintId = useId();
  // One unit unless the seller asks for more.
  const [quantity, setQuantity] = useState("1");
  const validSearch = search.trim().length >= 2;
  const showHint = useShortSearchHint(search);

  return (
    <Card title="Buscar produtos">
      <div className="grid gap-4">
        <div className="grid gap-2">
          <label className="font-display text-ink-muted grid gap-2 font-semibold">
            Buscar produto
            <input
              type="search"
              maxLength={100}
              value={search}
              aria-describedby={showHint ? hintId : undefined}
              onChange={(event) => onSearch(event.currentTarget.value)}
              placeholder="Código ou descrição"
              className="border-line-forte bg-surface text-ink min-h-12 w-full rounded-md border px-3"
            />
          </label>
          {/* Right under the search field, so it never reads as a quantity rule. */}
          <p id={hintId} role="status" className="empty:hidden">
            {showHint ? SHORT_SEARCH_HINT : ""}
          </p>
        </div>
        <label className="font-display text-ink-muted grid gap-2 font-semibold">
          Quantidade para adicionar
          <input
            type="number"
            min={1}
            max={9999}
            step={1}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.currentTarget.value)}
            className="border-line-forte bg-surface text-ink min-h-12 w-full rounded-md border px-3 tabular-nums sm:max-w-40"
          />
        </label>
        <p role="status" className="sr-only">
          {addedMessage ?? ""}
        </p>
        {validSearch && loading ? (
          <p role="status">Buscando produtos…</p>
        ) : null}
        {validSearch && failed ? (
          <div role="alert" className="grid justify-items-start gap-2">
            <p>Não foi possível buscar produtos.</p>
            <Button variant="secondary" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        ) : null}
        {validSearch && !loading && !failed && products.length === 0 ? (
          <p>Nenhum produto encontrado.</p>
        ) : null}
        {validSearch && !failed && products.length > 0 ? (
          <ul className="grid gap-3">
            {products.map((product) => {
              const added = orderCodes.includes(product.code);
              return (
                <li
                  key={product.code}
                  className="border-line grid min-w-0 gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="grid min-w-0 gap-1">
                    <p className="font-semibold">{product.description}</p>
                    <p className="text-ink-muted text-sm tabular-nums">
                      {product.code} · {product.unit}
                    </p>
                    <p className="font-display text-ink text-xl font-bold tabular-nums">
                      {formatCents(product.listPriceCents)}
                    </p>
                  </div>
                  {/* The visible text stays short; the name keeps the product. */}
                  <Button
                    variant={added ? "chosen" : "choice"}
                    disabled={locked}
                    busy={busy}
                    aria-label={
                      added
                        ? `Adicionado: ${product.description}. Adicionar mais`
                        : `Adicionar ${product.description}`
                    }
                    onClick={() => onAdd(product, quantity)}
                  >
                    {added ? (
                      <>
                        Adicionado <span aria-hidden="true">✓</span>
                      </>
                    ) : (
                      "Adicionar"
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}
