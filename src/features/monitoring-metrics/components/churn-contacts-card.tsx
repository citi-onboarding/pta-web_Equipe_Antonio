import { Card } from "@/shared/ui/card";

import type { MonitoringMonth } from "../types/monitoring-metrics";
import { Figure, NotMeasured } from "./metric-parts";

export function ChurnContactsCard({
  contacts,
  measuredSince,
}: {
  contacts: MonitoringMonth["churnContacts"];
  measuredSince: string | null;
}) {
  return (
    <Card title="Contatos de clientes em risco" headingLevel={3}>
      {contacts === null ? (
        <NotMeasured since={measuredSince} />
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="flex flex-col gap-2">
            <Figure
              label="Clientes contatados"
              value={contacts.contactedCustomers}
            />
            <Figure
              label="Compraram depois do contato"
              value={contacts.returnedCustomers}
            />
            <Figure
              label="Ainda em observação"
              value={contacts.stillObserving}
            />
          </dl>
          <p className="text-ink-muted text-sm">
            Clientes que compraram depois do contato (até 90 dias). Isso não
            mostra que o contato causou a compra.
          </p>
        </div>
      )}
    </Card>
  );
}
