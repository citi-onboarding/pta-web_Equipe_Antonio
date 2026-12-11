import { useEffect, useId, useRef } from "react";

import type { OrderImport } from "@/shared/lib/order-import";

import { lastRefusalNote } from "../lib/order-refusals";
import { importReviewReasons } from "../lib/order-review";
import { useReviewConfirmation } from "../queries/use-review-confirmation";
import type { SendFollowUp } from "../queries/use-followed-order";
import type { OrderSubmission } from "../queries/use-order-submission";
import type { OrderDetail } from "../types/order";
import { OrderAlert } from "./order-notice";
import { PriceChangeReview } from "./price-change-review";
import { ReviewConfirmation } from "./review-confirmation";
import { SubmissionAnswer } from "./submission-answer";
import { SubmissionStatus } from "./submission-status";

export function SubmitPanel({
  order,
  submission,
  itemsBusy = false,
  unsaved = false,
  importLines = [],
  importReview = null,
  importError = false,
  followUp: { following, tooLong, awaitingRead },
}: {
  order: OrderDetail;
  submission: OrderSubmission;
  /** Items are being saved or checked: sending waits without looking off. */
  itemsBusy?: boolean;
  /** A quantity typed on the page is not confirmed by the server yet. */
  unsaved?: boolean;
  /** The lines of the PDF the draft came from, when it came from one. */
  importLines?: OrderImport["lines"];
  importReview?: OrderImport["review"];
  /** Until the import can be read, its review state is unknown. */
  importError?: boolean;
  followUp: SendFollowUp;
}) {
  const { outcome, sending, locked, send, focusPending, focusSettled } =
    submission;
  const region = useRef<HTMLDivElement>(null);
  const problem = outcome?.kind === "failed" ? outcome.problem : null;
  const unsavedId = useId();
  const draft = order.status === "DRAFT";
  const confirmation = useReviewConfirmation(
    order.items,
    problem?.kind === "review-required",
  );
  // A draft read from a PDF needs the stored review of its current items; the
  // checkbox is only for a manual one.
  const fromPdf = importLines.length > 0;
  const pdfReason =
    draft && fromPdf && !importReview?.current
      ? importReviewReasons[importReview ? "stale" : "missing"]
      : null;
  const pdfReasonId = useId();
  const importErrorId = useId();
  const confirmable = draft && !fromPdf && !importError && confirmation.needed;
  const unreviewed = confirmable && !confirmation.confirmed;
  const disabled =
    locked ||
    awaitingRead ||
    (draft && unsaved) ||
    (draft && importError) ||
    unreviewed ||
    pdfReason !== null;
  const reviewId = useId();
  const lockReasons =
    [
      draft && unsaved && unsavedId,
      unreviewed && reviewId,
      pdfReason !== null && pdfReasonId,
      draft && importError && importErrorId,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  const submit = (quote?: string) =>
    send({
      action: "submit",
      quote,
      reviewConfirmed: confirmable && confirmation.confirmed,
    });
  const inProgress =
    sending || following || (order.status === "SENDING" && !tooLong);

  // The activated button leaves the page; the result takes the focus it held.
  useEffect(() => {
    if (!focusPending()) return;
    if (document.activeElement === document.body) region.current?.focus();
    if (!inProgress && !locked) focusSettled();
  });

  const review =
    order.status === "DRAFT" && problem?.kind === "prices-changed"
      ? problem
      : null;
  const refusal =
    order.status === "DRAFT" && problem?.kind !== "erp-refused"
      ? lastRefusalNote(order)
      : undefined;
  // A credit block takes the order out of draft; until a read says so, or says
  // otherwise, the block on screen stands in for the status.
  const awaitingBlock = problem?.kind === "credit-blocked";
  const showStatus =
    !review &&
    !(awaitingBlock && (locked || order.status === "CREDIT_BLOCKED"));

  return (
    <div ref={region} tabIndex={-1} className="grid min-w-0 gap-3">
      {inProgress ? (
        <p role="status">Enviando…</p>
      ) : (
        <SubmissionAnswer
          outcome={outcome}
          status={order.status}
          locked={locked}
        />
      )}
      {refusal ? (
        <OrderAlert>{`Última recusa do ERP: ${refusal}`}</OrderAlert>
      ) : null}
      {draft && importError ? (
        <p id={importErrorId} role="alert">
          Não foi possível conferir as linhas do PDF. Tente carregar as linhas
          novamente antes de enviar.
        </p>
      ) : null}
      {confirmable && !inProgress && (showStatus || review) ? (
        <ReviewConfirmation
          id={reviewId}
          confirmed={confirmation.confirmed}
          onChange={confirmation.confirm}
        />
      ) : null}
      {!inProgress && showStatus ? (
        <SubmissionStatus
          order={order}
          disabled={disabled}
          waiting={itemsBusy}
          describedBy={lockReasons}
          sentNumber={order.erpOrderNumber ?? submission.sentNumber}
          valuesChanged={outcome?.kind === "sent" && outcome.valuesChanged}
          onSend={() => submit()}
          onRetry={() => send({ action: "retry" })}
        />
      ) : null}
      {review && !inProgress ? (
        <PriceChangeReview
          changes={review.items}
          items={order.items}
          newTotalCents={review.newTotalCents}
          disabled={disabled}
          waiting={itemsBusy}
          describedBy={lockReasons}
          onConfirm={() => submit(review.quote)}
        />
      ) : null}
      {pdfReason !== null ? (
        // The refusal alert already shows these words: keep them once.
        <p
          id={pdfReasonId}
          className={
            problem?.kind === "import-review-required" || inProgress
              ? "sr-only"
              : "text-ink-muted"
          }
        >
          {pdfReason}
        </p>
      ) : null}
      {draft && unsaved && !inProgress ? (
        <p id={unsavedId} className="text-ink-muted">
          Aguarde salvar ou corrija as quantidades alteradas antes de enviar.
        </p>
      ) : null}
    </div>
  );
}
