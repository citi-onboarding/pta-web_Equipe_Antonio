import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useParams } from "react-router-dom";

import type { OrderItemInput } from "@/features/orders/api/update-order-items";
import { OrderEditor } from "@/features/orders/components/order-editor";
import {
  addLine,
  parseQuantity,
  removeLine,
  setLineQuantity,
} from "@/features/orders/lib/order-lines";
import {
  isOrderAccessError,
  isUnconfirmedReplacement,
  needsOrderRead,
  saveErrorMessage,
} from "@/features/orders/lib/order-problems";
import {
  orderQueryOptions,
  productsQueryOptions,
} from "@/features/orders/queries/order-queries";
import { orderSchema, type Product } from "@/features/orders/types/order";
import { ApiError } from "@/shared/lib/api/errors";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";

import { useOrdersSource } from "../orders-source";

/** The server answers 400 to an id that is not a UUID; no read can fix it. */
function isInvalidOrderId(error: Error): boolean {
  return error instanceof ApiError && error.status === 400;
}

function readError(error: Error): string {
  if (error instanceof ApiError && error.status === 403)
    return "Você não tem acesso a este pedido.";
  if (
    (error instanceof ApiError && error.status === 404) ||
    isInvalidOrderId(error)
  )
    return "Pedido não encontrado.";
  return "Não foi possível carregar o pedido.";
}

function lineError(
  reason: "invalid-quantity" | "quantity-too-large" | "too-many-items",
) {
  if (reason === "too-many-items") return "Um pedido tem até 50 itens";
  if (reason === "quantity-too-large")
    return "A quantidade total do produto passa de 9.999.";
  return "Informe uma quantidade inteira de 1 a 9.999.";
}

export function OrderDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  // An address whose id is not a UUID cannot hold a draft, so it is not read.
  if (!orderSchema.shape.id.safeParse(id).success) {
    return (
      <div className="grid justify-items-start gap-4">
        <PageHeading title="Pedido" />
        <div role="alert">
          <p>Pedido não encontrado.</p>
        </div>
      </div>
    );
  }
  return <OrderDraft key={id} id={id} />;
}

function OrderDraft({ id }: { id: string }) {
  const source = useOrdersSource();
  const cache = useQueryClient();
  const orderOptions = orderQueryOptions(source, id);
  const orderKey = orderOptions.queryKey;
  const query = useQuery(orderOptions);
  const [search, setSearch] = useState("");
  const settledSearch = useDebouncedValue(search, 300).trim();
  const searchReady = search.trim() === settledSearch;
  const products = useQuery(productsQueryOptions(source, settledSearch));
  const [inputError, setInputError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<{
    accessError: ApiError | null;
    dataUpdateCount: number | undefined;
  } | null>(null);
  // Counts refused or unconfirmed replacements so the quantity fields return
  // to the confirmed draft even when the confirmed quantity did not change.
  const [failedSaves, setFailedSaves] = useState(0);
  const saving = useRef(false);
  const mutation = useMutation({
    // A read sent before this replacement may answer after it and would put
    // the older draft back; cancel reads around the write so it cannot.
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: (items: OrderItemInput[]) => source.replaceItems(id, items),
    onSuccess: async (confirmed) => {
      await cache.cancelQueries({ queryKey: orderKey });
      cache.setQueryData(orderKey, confirmed);
      setRecovery(null);
      setInputError(null);
    },
    onError: (error) => {
      setFailedSaves((count) => count + 1);
      const accessError = isOrderAccessError(error) ? error : null;
      if (accessError || isUnconfirmedReplacement(error)) {
        setRecovery({
          accessError,
          dataUpdateCount: cache.getQueryState(orderKey)?.dataUpdateCount,
        });
      }
      if (needsOrderRead(error))
        void cache.invalidateQueries({ queryKey: orderKey });
    },
    onSettled: () => {
      saving.current = false;
    },
  });

  // A successful read advances the count even when the server returns the
  // same draft. An in-flight or failed read cannot unlock further edits.
  const recovering =
    recovery !== null &&
    recovery.dataUpdateCount === cache.getQueryState(orderKey)?.dataUpdateCount;
  const readFailure = query.error ?? (recovering ? recovery.accessError : null);
  // Only a read made since this page opened is shown, so a cached draft never
  // appears before the server answers (for instance with 403 or 404).
  const order =
    readFailure || !query.isFetchedAfterMount ? undefined : query.data;
  function save(items: OrderItemInput[]) {
    if (saving.current || recovering || !order || order.status !== "DRAFT")
      return;
    saving.current = true;
    setInputError(null);
    mutation.mutate(items);
  }
  function currentItems() {
    return (
      order?.items.map(({ productCode, quantity }) => ({
        productCode,
        quantity,
      })) ?? []
    );
  }
  function add(product: Product, text: string) {
    const quantity = parseQuantity(text);
    if (quantity === null) {
      setInputError(lineError("invalid-quantity"));
      return;
    }
    const next = addLine(currentItems(), product.code, quantity);
    if (!next.ok) {
      setInputError(lineError(next.reason));
      return;
    }
    save(next.items);
  }
  function changeQuantity(code: string, text: string) {
    const quantity = parseQuantity(text);
    if (quantity === null) {
      setInputError(lineError("invalid-quantity"));
      return;
    }
    const next = setLineQuantity(currentItems(), code, quantity);
    if (!next.ok) {
      setInputError(lineError(next.reason));
      return;
    }
    save(next.items);
  }

  if (!order) {
    return (
      <div className="grid justify-items-start gap-4">
        <PageHeading title="Pedido" />
        {readFailure ? (
          <div role="alert" className="grid justify-items-start gap-3">
            <p>{readError(readFailure)}</p>
            {!isOrderAccessError(readFailure) &&
            !isInvalidOrderId(readFailure) ? (
              <Button variant="secondary" onClick={() => void query.refetch()}>
                Tentar novamente
              </Button>
            ) : null}
          </div>
        ) : (
          <p role="status">Carregando pedido…</p>
        )}
      </div>
    );
  }

  return (
    <OrderEditor
      order={order}
      sample={source.kind === "example"}
      search={search}
      onSearch={setSearch}
      products={
        searchReady && settledSearch.length >= 2 && !products.isError
          ? (products.data?.products ?? [])
          : []
      }
      searching={
        search.trim().length >= 2 && (!searchReady || products.isPending)
      }
      searchError={searchReady && products.isError}
      onRetrySearch={() => void products.refetch()}
      onAdd={add}
      onQuantity={changeQuantity}
      onRemove={(code) => save(removeLine(currentItems(), code))}
      saving={mutation.isPending}
      recovering={recovering}
      failedSaves={failedSaves}
      error={
        inputError ?? (mutation.error ? saveErrorMessage(mutation.error) : null)
      }
    />
  );
}
