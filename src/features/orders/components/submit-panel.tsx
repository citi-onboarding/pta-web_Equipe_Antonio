import { useEffect, useId, useRef } from "react";

import { lastRefusalNote } from "../lib/order-refusals";
import type { SendFollowUp } from "../queries/use-followed-order";
import type { OrderSubmission } from "../queries/use-order-submission";
import type { OrderDetail } from "../types/order";
import { OrderAlert } from "./order-notice";
import { PriceChangeReview } from "./price-change-review";
import { SubmissionAnswer } from "./submission-answer";
import { SubmissionStatus } from "./submission-status";

export function SubmitPanel({
  order,
  submission,
  itemsBusy = false,
  unsaved = false,
  followUp: { following, tooLong, awaitingRead },
}: {
  order: OrderDetail;
  submission: OrderSubmission;
  /** Items are being saved or checked: sending waits without looking off. */
  itemsBusy?: boolean;
  /** A quantity typed on the page is not confirmed by the server yet. */
  unsaved?: boolean;
  followUp: SendFollowUp;
}) {
  const { outcome, sending, locked, send, focusPending, focusSettled } =
    submission;
  const region = useRef<HTMLDivElement>(null);
  const problem = outcome?.kind === "failed" ? outcome.problem : null;
  const unsavedId = useId();
  const draft = order.status === "DRAFT";
  const disabled = locked || awaitingRead || (draft && unsaved);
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
      {!inProgress && showStatus ? (
        <SubmissionStatus
          order={order}
          disabled={disabled}
          waiting={itemsBusy}
          describedBy={draft && unsaved ? unsavedId : undefined}
          sentNumber={order.erpOrderNumber ?? submission.sentNumber}
          valuesChanged={outcome?.kind === "sent" && outcome.valuesChanged}
          onSend={() => send({ action: "submit" })}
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
          describedBy={unsaved ? unsavedId : undefined}
          onConfirm={() => send({ action: "submit", quote: review.quote })}
        />
      ) : null}
      {draft && unsaved && !inProgress ? (
        <p id={unsavedId} className="text-ink-muted">
          Aguarde salvar ou corrija as quantidades alteradas antes de enviar.
        </p>
      ) : null}
    </div>
  );
}
