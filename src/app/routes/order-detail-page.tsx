import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import type { OrderItemInput } from "@/features/orders/api/update-order-items";
import { OrderEditor } from "@/features/orders/components/order-editor";
import { OrderHistory } from "@/features/orders/components/order-history";
import { OrderView } from "@/features/orders/components/order-view";
import { SubmitPanel } from "@/features/orders/components/submit-panel";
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
import { useOrderSubmission } from "@/features/orders/queries/use-order-submission";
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
  return "Informe uma quantidade inteira de 1 a 9.999.";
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
  const submission = useOrderSubmission(source, id);
  const sendBusy = submission.sending || submission.locked;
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
  function save(items: OrderItemInput[]) {
    if (
      !canEdit ||
      saving.current ||
      recovering ||
      sendBusy ||
      !order ||
      order.status !== "DRAFT"
    )
      return;
    saving.current = true;
    setInputError(null);
    submission.clear();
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

  // Only the seller who owns the order may send it; the server decides again.
  const panel =
    role === "SELLER" && order.credit !== null && order.isOwner !== false ? (
      <SubmitPanel
        order={order}
        submission={submission}
        itemsBusy={mutation.isPending || recovering}
      />
    ) : null;
  // Once a send from this page takes the order out of draft, the editor gives
  // way to the detail; a refusal brings the order, and the editor, back.
  const leftBySending = submission.startedHere && order.status !== "DRAFT";

  if (!canEdit || order.credit === null || leftBySending) {
    return (
      <OrderView
        order={order}
        sample={source.kind === "example"}
        actions={panel}
      />
    );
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
        onQuantity={changeQuantity}
        onRemove={(code) => save(removeLine(currentItems(), code))}
        saving={mutation.isPending}
        recovering={recovering}
        locked={sendBusy}
        failedSaves={failedSaves}
        error={
          inputError ??
          (mutation.error ? saveErrorMessage(mutation.error) : null)
        }
      />
      {panel}
      <OrderHistory history={order.history} />
    </>
  );
}
