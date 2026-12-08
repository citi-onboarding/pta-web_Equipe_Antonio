import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ChurnRiskFilters } from "@/features/churn-risk/components/churn-risk-filters";
import type { RiskBandFilter } from "@/features/churn-risk/components/churn-risk-filters";
import { ChurnRiskTable } from "@/features/churn-risk/components/churn-risk-table";
import { churnRiskQueryOptions } from "@/features/churn-risk/queries/churn-risk-queries";
import type { ChurnRiskList } from "@/features/churn-risk/types/churn-risk";
import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";
import { PageHeading } from "@/shared/ui/page-heading";

import { useChurnRiskSource } from "../churn-risk-source";
import { navigation } from "../navigation";

export function AtRiskCustomersPage({
  role,
  userId,
}: {
  role: "MANAGER" | "SELLER";
  userId: string;
}) {
  const source = useChurnRiskSource(role, userId);
  const queryClient = useQueryClient();
  const options = churnRiskQueryOptions(source, role, userId);
  const list = useQuery(options);
  const [seller, setSeller] = useState("");
  const [band, setBand] = useState<RiskBandFilter>("all");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const contact = useMutation({
    mutationFn: (code: string) => source.markContact(code),
    onSuccess: (mark, code) => {
      queryClient.setQueryData<ChurnRiskList>(options.queryKey, (current) =>
        current
          ? {
              ...current,
              customers: current.customers.map((customer) =>
                customer.customerCode === code
                  ? { ...customer, contactedAt: mark.contactedAt }
                  : customer,
              ),
            }
          : current,
      );
      setErrorCode(null);
    },
    onError: (_error, code) => setErrorCode(code),
  });

  const customers = list.data?.customers ?? [];
  const sellers = new Set(customers.map((customer) => customer.seller));
  const activeSeller = sellers.has(seller) ? seller : "";
  if (activeSeller !== seller) setSeller(activeSeller);
  const portfolio =
    role === "MANAGER" && activeSeller
      ? customers.filter((customer) => customer.seller === activeSeller)
      : customers;
  const counts =
    role === "MANAGER" && activeSeller
      ? {
          high: portfolio.filter((customer) => customer.band === "high").length,
          medium: portfolio.filter((customer) => customer.band === "medium")
            .length,
        }
      : list.data?.counts;
  const visible =
    band === "all" || role === "SELLER"
      ? portfolio
      : portfolio.filter((customer) => customer.band === band);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={navigation.atRiskCustomers.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult
        query={list}
        errorMessage="Não foi possível carregar os clientes em risco"
        retryLabel="Tentar de novo"
      >
        {(data) => (
          <>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <p className="text-ink-muted">
                Calculado em {formatCivilDate(data.scoredOn)}
              </p>
              {data.source === "days_rule" ? (
                <p
                  role="note"
                  className="bg-warn-bg text-warn rounded-md px-3 py-2 font-semibold"
                >
                  Nota provisória: dias sem comprar
                </p>
              ) : null}
            </div>
            <Card title="Resumo" className="sm:max-w-md">
              <p className="tabular-nums">
                {counts?.high ?? 0} alto · {counts?.medium ?? 0} médio
              </p>
            </Card>
            {role === "MANAGER" ? (
              <ChurnRiskFilters
                customers={customers}
                seller={activeSeller}
                band={band}
                onSellerChange={setSeller}
                onBandChange={setBand}
              />
            ) : null}
            {visible.length === 0 ? (
              <p>Nenhum cliente em risco para os filtros selecionados.</p>
            ) : (
              <ChurnRiskTable
                customers={visible}
                role={role}
                pendingCode={
                  contact.isPending ? (contact.variables ?? null) : null
                }
                errorCode={errorCode}
                onContact={(code) => {
                  if (contact.isPending) return;
                  setErrorCode(null);
                  contact.mutate(code);
                }}
              />
            )}
          </>
        )}
      </QueryResult>
    </div>
  );
}
