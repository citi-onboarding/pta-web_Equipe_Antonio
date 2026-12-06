import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import type { OrderItemInput } from "@/features/orders/api/update-order-items";
import { OrderEditor } from "@/features/orders/components/order-editor";
import { OrderHistory } from "@/features/orders/components/order-history";
import { OrderView } from "@/features/orders/components/order-view";
import {
  addLine,
  INVALID_QUANTITY_MESSAGE,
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
import {
  orderSchema,
  type OrderDetail,
  type Product,
} from "@/features/orders/types/order";
import { ApiError } from "@/shared/lib/api/errors";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation, navigationLabel, type PortalRole } from "../navigation";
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
  return INVALID_QUANTITY_MESSAGE;
}

export function OrderDetailPage({ role }: { role: PortalRole }) {
  const { id = "" } = useParams<{ id: string }>();
  const { state } = useLocation();
  const search: unknown = state?.listSearch;
  const validId = orderSchema.shape.id.safeParse(id).success;

  return (
    <div className="grid min-w-0 gap-4">
      <Link
        className="text-azul w-fit font-semibold underline underline-offset-4"
        to={{
          pathname: navigation.orders.path,
          search:
            typeof search === "string" && search.startsWith("?") ? search : "",
        }}
      >
        ← {navigationLabel(navigation.orders, role)}
      </Link>
      {validId ? (
        <OrderDraft key={id} id={id} role={role} />
      ) : (
        <div className="grid gap-4">
          <PageHeading title="Pedido" />
          <p role="alert">Pedido não encontrado.</p>
        </div>
      )}
    </div>
  );
}

function OrderDraft({ id, role }: { id: string; role: PortalRole }) {
  const source = useOrdersSource(role);
  const cache = useQueryClient();
  const orderOptions = orderQueryOptions(source, id);
  const orderKey = orderOptions.queryKey;
  const query = useQuery(orderOptions);
  const [search, setSearch] = useState("");
  const settledSearch = useDebouncedValue(search, 300).trim();
  const searchReady = search.trim() === settledSearch;
  const [inputError, setInputError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<{
    accessError: ApiError | null;
    dataUpdateCount: number | undefined;
  } | null>(null);
  // Counts refused or unconfirmed replacements so the quantity fields return
  // to the confirmed draft even when the confirmed quantity did not change.
  const [failedSaves, setFailedSaves] = useState(0);
  const saving = useRef(false);
  // Quantities typed while a replacement is pending: the latest one per
  // product is sent once that replacement is confirmed.
  const queuedQuantities = useRef(new Map<string, number>());
  // Each line's latest typed quantity that is queued or being saved and still
  // differs from the confirmed draft. A line's field follows the confirmed
  // quantity only when nothing is wanted for it, so a code leaves this map as
  // soon as its quantity is confirmed, dropped or equal to the draft.
  const [wantedQuantities, setWantedQuantities] = useState<
    ReadonlyMap<string, number>
  >(() => new Map());
  function forgetWanted(settled: (code: string, quantity: number) => boolean) {
    setWantedQuantities((previous) => {
      const next = new Map(previous);
      for (const [code, quantity] of previous)
        if (settled(code, quantity)) next.delete(code);
      return next.size === previous.size ? previous : next;
    });
  }
  function rememberWanted(code: string, quantity: number) {
    setWantedQuantities((previous) => new Map(previous).set(code, quantity));
  }
  // The product whose add is being saved, announced once confirmed.
  const adding = useRef<Product | null>(null);
  // Each confirmed add is announced, even the same product twice in a row:
  // the count changes the region's text, which a repeated message would not.
  const [added, setAdded] = useState<{ text: string; count: number } | null>(
    null,
  );
  const addedMessage =
    added === null ? null : `${added.text}${added.count % 2 ? "" : "\u00a0"}`;
  const mutation = useMutation({
    // A read sent before this replacement may answer after it and would put
    // the older draft back; cancel reads around the write so it cannot.
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: (items: OrderItemInput[]) => source.replaceItems(id, items),
    onSuccess: async (confirmed) => {
      await cache.cancelQueries({ queryKey: orderKey });
      cache.setQueryData<OrderDetail>(orderKey, (previous) => ({
        ...confirmed,
        history: previous?.history ?? [],
      }));
      setRecovery(null);
      setInputError(null);
      const queued = new Set(queuedQuantities.current.keys());
      forgetWanted((code, quantity) => {
        if (queued.has(code)) return false;
        const line = confirmed.items.find(
          (entry) => entry.productCode === code,
        );
        return line === undefined || line.quantity === quantity;
      });
      const product = adding.current;
      if (product)
        setAdded((previous) => ({
          text: `${product.description} adicionado ao pedido.`,
          count: (previous?.count ?? 0) + 1,
        }));
      adding.current = null;
    },
    onError: (error) => {
      // Fields return to the confirmed draft, so queued edits are dropped.
      queuedQuantities.current.clear();
      setWantedQuantities(new Map());
      adding.current = null;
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
  const [openedEditor, setOpenedEditor] = useState(false);
  const isDraft = order?.status === "DRAFT";
  const canEdit =
    role === "SELLER" &&
    order !== undefined &&
    order.credit !== null &&
    (isDraft || openedEditor);
  if (canEdit && !openedEditor) setOpenedEditor(true);
  const products = useQuery(
    productsQueryOptions(source, canEdit && isDraft ? settledSearch : ""),
  );
  function save(items: OrderItemInput[]): boolean {
    if (
      !canEdit ||
      saving.current ||
      recovering ||
      !order ||
      order.status !== "DRAFT"
    )
      return false;
    saving.current = true;
    setInputError(null);
    mutation.mutate(items);
    return true;
  }
  const flushQueuedQuantities = useEffectEvent(() => {
    const queued = queuedQuantities.current;
    if (queued.size === 0 || saving.current) return;
    queuedQuantities.current = new Map();
    const changed = new Set<string>();
    const items = currentItems().map((line) => {
      const quantity = queued.get(line.productCode);
      if (quantity === undefined || quantity === line.quantity) return line;
      changed.add(line.productCode);
      return { ...line, quantity };
    });
    // A queued quantity equal to the draft, or for a line no longer in it,
    // needs no save, so its field follows the draft again.
    const saved = changed.size > 0 && save(items);
    forgetWanted((code) => queued.has(code) && !(saved && changed.has(code)));
  });
  useEffect(() => {
    if (!mutation.isPending) flushQueuedQuantities();
  }, [mutation.isPending, order]);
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
    if (save(next.items)) adding.current = product;
  }
  function changeQuantity(code: string, quantity: number) {
    if (!canEdit || recovering || !order || order.status !== "DRAFT") return;
    if (saving.current) {
      // Saved after the pending replacement, from the draft it confirms.
      queuedQuantities.current.set(code, quantity);
      rememberWanted(code, quantity);
      setInputError(null);
      return;
    }
    const confirmed = order.items.find((line) => line.productCode === code);
    if (confirmed?.quantity === quantity) {
      forgetWanted((wanted) => wanted === code);
      setInputError(null);
      return;
    }
    const next = setLineQuantity(currentItems(), code, quantity);
    if (!next.ok) {
      setInputError(lineError(next.reason));
      return;
    }
    if (save(next.items)) rememberWanted(code, quantity);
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
                Tentar de novo
              </Button>
            ) : null}
          </div>
        ) : (
          <p role="status">Carregando pedido…</p>
        )}
      </div>
    );
  }

  if (!canEdit || order.credit === null) {
    return <OrderView order={order} sample={source.kind === "example"} />;
  }

  return (
    <>
      <OrderEditor
        order={{ ...order, credit: order.credit }}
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
        wantedQuantities={wantedQuantities}
        onQuantity={changeQuantity}
        onRemove={(code) => save(removeLine(currentItems(), code))}
        saving={mutation.isPending}
        recovering={recovering}
        failedSaves={failedSaves}
        error={
          inputError ??
          (mutation.error ? saveErrorMessage(mutation.error) : null)
        }
        addedMessage={addedMessage}
      />
      <OrderHistory history={order.history} />
    </>
  );
}
