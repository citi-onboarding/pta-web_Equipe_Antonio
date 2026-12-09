import type { CustomerRecord } from "../types/customer-lookup";

export function FormerSellerNotice({
  seller,
}: {
  seller: CustomerRecord["seller"];
}) {
  return (
    <p className="notice-bar text-ink">
      Este cliente agora é atendido por {seller}. Você vê só os títulos do
      período em que o atendeu.
    </p>
  );
}
