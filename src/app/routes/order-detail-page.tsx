import {
  onlineManager,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useBlocker, useLocation, useParams } from "react-router-dom";

import type { OrderItemInput } from "@/features/orders/api/update-order-items";
import { FinanceArea } from "@/features/orders/components/finance-area";
import { FollowUpNotice } from "@/features/orders/components/follow-up-notice";
import { LeaveWhileSavingNotice } from "@/features/orders/components/leave-while-saving-notice";
import { ImportLinesPanel } from "@/features/orders/components/import-lines-panel";
import { OrderEditor } from "@/features/orders/components/order-editor";
import { OrderHistory } from "@/features/orders/components/order-history";
import { OrderAlert } from "@/features/orders/components/order-notice";
import { ReturnToDraftPanel } from "@/features/orders/components/return-to-draft-panel";
import { OrderView } from "@/features/orders/components/order-view";
import { SubmitPanel } from "@/features/orders/components/submit-panel";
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
  orderQueryKey,
  importLinesQueryKey,
  importLinesQueryOptions,
  productsQueryOptions,
} from "@/features/orders/queries/order-queries";
import { useForwardOrder } from "@/features/orders/queries/use-forward-order";
import { useImportReview } from "@/features/orders/queries/use-import-review";
import { useFollowedOrder } from "@/features/orders/queries/use-followed-order";
import { useOrderSubmission } from "@/features/orders/queries/use-order-submission";
import { useReturnToDraft } from "@/features/orders/queries/use-return-to-draft";
import { useUnsavedQuantities } from "@/features/orders/queries/use-unsaved-quantities";
import {
  orderSchema,
  type OrderDetail,
  type Product,
} from "@/features/orders/types/order";
import { ApiError } from "@/shared/lib/api/errors";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { BackLink, BackLinks } from "@/shared/ui/back-link";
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

export function OrderDetailPage({
  role,
  userId,
}: {
  role: PortalRole;
  userId: string;
}) {
  const { id = "" } = useParams<{ id: string }>();
  const { state } = useLocation();
  const search: unknown = state?.listSearch;
  const fileName: unknown = state?.originFileName;
  const validId = orderSchema.shape.id.safeParse(id).success;

  const ordersLink = (
    <BackLink
      to={{
        pathname: navigation.orders.path,
        search:
          typeof search === "string" && search.startsWith("?") ? search : "",
      }}
    >
      {navigationLabel(navigation.orders, role)}
    </BackLink>
  );

  return (
    <div className="grid min-w-0 gap-6">
      {validId ? (
        <OrderDraft
          key={id}
          id={id}
          role={role}
          userId={userId}
          originFileName={typeof fileName === "string" ? fileName : undefined}
          ordersLink={ordersLink}
        />
      ) : (
        <div className="grid gap-4">
          <BackLinks>{ordersLink}</BackLinks>
          <PageHeading title="Pedido" />
          <p role="alert">Pedido não encontrado.</p>
        </div>
      )}
    </div>
  );
}

function OrderDraft({
  id,
  role,
  userId,
  originFileName,
  ordersLink,
}: {
  id: string;
  role: PortalRole;
  userId: string;
  originFileName?: string;
  /** Back to the order list; the editor puts the customer's record beside it. */
  ordersLink: ReactNode;
}) {
  const source = useOrdersSource(role);
  const cache = useQueryClient();
  const orderKey = orderQueryKey(source, id);
  const submission = useOrderSubmission(source, id, userId);
  // A forward ends the blocked-send alert of this page: the order moved on.
  const forwarding = useForwardOrder(source, id, submission.clear);
  const returning = useReturnToDraft(source, id, submission.clear);
  const followUp = useFollowedOrder(source, id, submission);
  const { query } = followUp;
  const quantities = useUnsavedQuantities();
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
  const sendBusy =
    submission.sending ||
    submission.locked ||
    followUp.send.following ||
    followUp.send.awaitingRead;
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
    networkMode: "always",
    retry: false,
    // A read sent before this replacement may answer after it and would put
    // the older draft back; cancel reads around the write so it cannot.
    onMutate: () => cache.cancelQueries({ queryKey: orderKey }),
    mutationFn: (items: OrderItemInput[]) => source.replaceItems(id, items),
    onSuccess: async (confirmed) => {
      await cache.cancelQueries({ queryKey: orderKey });
      // The replacement answers neither the history nor the sending flag.
      cache.setQueryData<OrderDetail>(orderKey, (previous) => ({
        ...confirmed,
        canReturnToDraft: false,
        history: previous?.history ?? [],
        submissionEnabled: previous?.submissionEnabled ?? false,
      }));
      // The stored review may no longer be of these items.
      void cache.invalidateQueries({
        queryKey: importLinesQueryKey(source, id),
      });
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
  const readFailure =
    followUp.failure ?? (recovering ? recovery.accessError : null);
  // Only a read made since this page opened is shown, so a cached draft never
  // appears before the server answers (for instance with 403 or 404).
  const order =
    readFailure || !query.isFetchedAfterMount ? undefined : query.data;
  const [openedEditor, setOpenedEditor] = useState(false);
  const isDraft = order?.status === "DRAFT";
  // Only the seller who owns the order edits it; when the server does not say,
  // the credit rule alone applies and the server decides on each save.
  const canEdit =
    role === "SELLER" &&
    order !== undefined &&
    order.credit !== null &&
    order.isOwner !== false &&
    (isDraft || openedEditor);
  if (canEdit && !openedEditor) setOpenedEditor(true);
  // Once a send from this page takes the order out of draft, the editor gives
  // way to the detail; a refusal brings the order, and the editor, back.
  const leftBySending =
    submission.startedHere && order !== undefined && order.status !== "DRAFT";
  const imported = useQuery(
    importLinesQueryOptions(source, id, canEdit && !leftBySending),
  );
  const importLines = imported.data?.orderId === id ? imported.data.lines : [];
  const importReview =
    imported.data?.orderId === id ? imported.data.review : null;
  const importError =
    imported.isError ||
    (imported.data !== undefined && imported.data.orderId !== id);
  const reviewing = useImportReview(source, id, submission.clear);
  const editLocked = sendBusy || reviewing.saving;
  const itemsDigest = order
    ? [...order.items]
        .sort((a, b) => a.productCode.localeCompare(b.productCode))
        .map((item) => `${item.productCode}:${item.quantity}`)
        .join("|")
    : null;
  const previousItemsDigest = useRef<string | null>(null);
  useEffect(() => {
    if (itemsDigest === null) return;
    if (
      previousItemsDigest.current !== null &&
      previousItemsDigest.current !== itemsDigest
    ) {
      void cache.invalidateQueries({
        queryKey: importLinesQueryKey(source, id),
      });
    }
    previousItemsDigest.current = itemsDigest;
  }, [cache, id, itemsDigest, source]);
  const products = useQuery(
    productsQueryOptions(source, canEdit && isDraft ? settledSearch : ""),
  );
  function save(items: OrderItemInput[]): boolean {
    if (
      !canEdit ||
      saving.current ||
      recovering ||
      editLocked ||
      !order ||
      order.status !== "DRAFT"
    )
      return false;
    saving.current = true;
    setInputError(null);
    submission.clear();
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
    if (changed.size > 0 && !saved) {
      // Nothing can be saved now (the draft is being checked or sent): the
      // changed quantities wait for the next confirmed draft instead of
      // being dropped without a word, and their fields keep the typed value.
      for (const [code, quantity] of queued)
        if (changed.has(code) && !queuedQuantities.current.has(code))
          queuedQuantities.current.set(code, quantity);
      forgetWanted((code) => queued.has(code) && !changed.has(code));
      return;
    }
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
    if (
      !canEdit ||
      recovering ||
      editLocked ||
      !order ||
      order.status !== "DRAFT"
    )
      return;
    if (saving.current) {
      if (!onlineManager.isOnline()) return "restore-quantity" as const;
      // Saved after the pending replacement, from the draft it confirms.
      queuedQuantities.current.set(code, quantity);
      rememberWanted(code, quantity);
      setInputError(null);
      return;
    }
    // Decided now, from the confirmed draft: a quantity still queued for this
    // line from before must not be applied over it later.
    queuedQuantities.current.delete(code);
    const confirmed = order.items.find((line) => line.productCode === code);
    if (confirmed?.quantity === quantity) {
      forgetWanted((wanted) => wanted === code);
      setInputError(null);
      return;
    }
    const next = setLineQuantity(currentItems(), code, quantity);
    if (!next.ok) {
      // The refused entry stays in its field; nothing is waiting to be saved.
      forgetWanted((wanted) => wanted === code);
      setInputError(lineError(next.reason));
      return;
    }
    if (save(next.items)) rememberWanted(code, quantity);
  }

  // Leaving while a quantity is typed, queued or being saved waits for the
  // save, or for the seller to choose; the page leaves on its own once
  // nothing is pending.
  const pendingEdits =
    quantities.unsaved || wantedQuantities.size > 0 || mutation.isPending;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      pendingEdits && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state === "blocked" && !pendingEdits) blocker.proceed();
  }, [blocker, pendingEdits]);

  if (!order) {
    return (
      <div className="grid justify-items-start gap-4">
        <BackLinks>{ordersLink}</BackLinks>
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
          <p role="status" className="ui-loading-status text-ink-muted">
            Carregando pedido…
          </p>
        )}
      </div>
    );
  }

  // Anyone may read a slow send again; only the seller who owns the order
  // gets the controls, and the server decides once more. Only the server says
  // whether it sends orders; while it does not, there is nothing to show or
  // follow.
  const submissionOn = order.submissionEnabled;
  const sendArea = submissionOn ? (
    <>
      <FollowUpNotice
        tooLong={followUp.send.tooLong}
        stale={followUp.stale}
        onRefresh={() => void query.refetch()}
      />
      {role === "SELLER" && order.credit !== null && order.isOwner !== false ? (
        <SubmitPanel
          order={order}
          submission={submission}
          itemsBusy={
            mutation.isPending ||
            recovering ||
            reviewing.saving ||
            imported.isFetching
          }
          unsaved={quantities.unsaved || wantedQuantities.size > 0}
          importLines={importLines}
          importReview={importReview}
          importError={importError}
          followUp={followUp.send}
        />
      ) : null}
    </>
  ) : null;
  const financeArea = (
    <FinanceArea order={order} role={role} forwarding={forwarding} />
  );
  const returnMessage = returning.messageFor(order.status);
  const returnFailure = returnMessage ? (
    <OrderAlert>{returnMessage}</OrderAlert>
  ) : null;
  const refusal =
    submission.outcome?.kind === "failed" &&
    submission.outcome.problem.kind === "erp-refused"
      ? submission.outcome.problem
      : null;

  if (!canEdit || order.credit === null || leftBySending) {
    return (
      <>
        <BackLinks>{ordersLink}</BackLinks>
        <OrderView
          order={order}
          sample={source.kind === "example"}
          actions={
            <>
              {sendArea}
              {financeArea}
              {order.canReturnToDraft ? (
                <ReturnToDraftPanel
                  pending={returning.pending}
                  isOwner={order.isOwner !== false}
                  onReturn={() =>
                    returning.returnToDraft(order.isOwner !== false)
                  }
                />
              ) : null}
              {returnFailure}
            </>
          }
        />
      </>
    );
  }

  return (
    <>
      <BackLinks>
        {ordersLink}
        <BackLink to={`/clientes/${encodeURIComponent(order.customer.code)}`}>
          Ficha do cliente
        </BackLink>
      </BackLinks>
      {blocker.state === "blocked" ? (
        <LeaveWhileSavingNotice
          saving={wantedQuantities.size > 0 || mutation.isPending}
          onStay={() => blocker.reset()}
          onLeave={() => blocker.proceed()}
        />
      ) : null}
      <OrderEditor
        order={{ ...order, credit: order.credit }}
        creditSource={order.credit.source}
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
        sendLocked={editLocked}
        notSentNotice={!submissionOn}
        refusedCodes={refusal?.productCodes}
        onUnsaved={quantities.mark}
        failedSaves={failedSaves}
        originFileName={originFileName}
        importLines={importLines}
        importPanel={
          <ImportLinesPanel
            lines={importLines}
            review={importReview}
            items={order.items}
            editable={isDraft && !sendBusy}
            waiting={mutation.isPending || recovering || imported.isFetching}
            unsaved={quantities.unsaved || wantedQuantities.size > 0}
            saving={reviewing.saving}
            failure={reviewing.failure}
            onConclude={reviewing.save}
          />
        }
        importLoading={imported.isLoading}
        importError={importError}
        onRetryImport={() => void imported.refetch()}
        error={
          inputError ??
          (mutation.error ? saveErrorMessage(mutation.error) : null)
        }
        addedMessage={addedMessage}
      />
      {sendArea}
      {financeArea}
      {returnFailure}
      <OrderHistory history={order.history} />
    </>
  );
}
