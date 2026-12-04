import { useState } from "react";

import { formatCents } from "@/shared/lib/currency";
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
}: {
  search: string;
  onSearch: (value: string) => void;
  products: Product[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onAdd: (product: Product, quantity: string) => void;
  busy: boolean;
}) {
  const [quantity, setQuantity] = useState("");
  const validSearch = search.trim().length >= 2;

  return (
    <Card title="Buscar produtos">
      <div className="grid gap-4">
        <label className="font-display text-ink-muted grid gap-2 font-semibold">
          Buscar produto
          <input
            type="search"
            maxLength={100}
            value={search}
            onChange={(event) => onSearch(event.currentTarget.value)}
            placeholder="Código ou descrição"
            className="border-line-forte bg-surface text-ink min-h-12 w-full rounded-md border px-3"
          />
        </label>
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
        {!validSearch ? <p>Digite ao menos 2 caracteres para buscar.</p> : null}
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
            {products.map((product) => (
              <li
                key={product.code}
                className="border-line grid min-w-0 gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{product.description}</p>
                  <p className="text-ink-muted text-sm tabular-nums">
                    {product.code} · {product.unit} ·{" "}
                    <span>{formatCents(product.listPriceCents)}</span>
                  </p>
                </div>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onAdd(product, quantity)}
                >
                  Adicionar {product.description}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  );
}
