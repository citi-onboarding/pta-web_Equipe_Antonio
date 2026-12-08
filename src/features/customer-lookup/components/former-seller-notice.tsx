import type { CustomerRecord } from "../types/customer-lookup";

export function FormerSellerNotice({
  seller,
}: {
  seller: CustomerRecord["seller"];
}) {
  return (
    <aside className="border-line bg-surface-raised rounded-md border p-4">
      <p>
        Este cliente agora é atendido por {seller}. Você vê só os títulos do
        período em que o atendeu.
      </p>
    </aside>
  );
}
