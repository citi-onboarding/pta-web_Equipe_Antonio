import type { OrderSubmission } from "../queries/use-order-submission";
import type { OrderStatus } from "../types/order";
import { BlockReasonsNotice, CreditBlockNotice } from "./credit-block-notice";
import { OrderAlert } from "./order-notice";

const retriedTooSoon =
  "O envio acabou de falhar. Aguarde cerca de 30 segundos e tente de novo.";

/** What the last send or retry of this page answered, when it needs words. */
export function SubmissionAnswer({
  outcome,
  status,
  locked,
}: {
  outcome: OrderSubmission["outcome"];
  status: OrderStatus;
  locked: boolean;
}) {
  if (outcome?.kind !== "failed") return null;
  const { problem, action } = outcome;
  switch (problem.kind) {
    case "credit-blocked":
      return <CreditBlockNotice credit={problem.credit} />;
    case "blocked":
      return (
        <BlockReasonsNotice
          title="Envio bloqueado"
          reasons={problem.reasons}
          credit={problem.credit}
        />
      );
    case "not-eligible":
      return (
        <BlockReasonsNotice
          title="Não dá para reenviar agora"
          reasons={problem.reasons}
        />
      );
    case "erp-refused":
      return <OrderAlert>{problem.detail}</OrderAlert>;
    case "unconfirmed":
      return status === "SENT" ? null : (
        <OrderAlert>{problem.message}</OrderAlert>
      );
    case "review-required":
    case "import-review-required":
    case "refused":
    case "unexpected":
      return <OrderAlert>{problem.message}</OrderAlert>;
    case "being-sent":
      return action === "retry" && !locked && status === "SEND_ERROR" ? (
        <OrderAlert>{retriedTooSoon}</OrderAlert>
      ) : null;
    default:
      return null;
  }
}
