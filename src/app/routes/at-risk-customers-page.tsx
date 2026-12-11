import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState } from "react";

import { ChurnRiskFilters } from "@/features/churn-risk/components/churn-risk-filters";
import type { RiskBandFilter } from "@/features/churn-risk/components/churn-risk-filters";
import { ChurnRiskTable } from "@/features/churn-risk/components/churn-risk-table";
import { RevenueAtStakeCard } from "@/features/churn-risk/components/revenue-at-stake-card";
import { sortRiskCustomers } from "@/features/churn-risk/lib/risk-sort";
import type { RiskSort } from "@/features/churn-risk/lib/risk-sort";
import { useContactOverrides } from "@/features/churn-risk/lib/contact-overrides";
import { churnRiskQueryOptions } from "@/features/churn-risk/queries/churn-risk-queries";
import type {
  ChurnContact,
  ChurnRiskCustomer,
  ChurnRiskList,
} from "@/features/churn-risk/types/churn-risk";
import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import { PageHeading } from "@/shared/ui/page-heading";
import { Toast } from "@/shared/ui/toast";

import { useChurnRiskSource } from "../churn-risk-source";
import { navigation } from "../navigation";

type ContactMutationVariables = {
  code: string;
  companyName: string;
  queryKey: ReturnType<typeof churnRiskQueryOptions>["queryKey"];
};

const PAGE_SUBTITLE =
  "Clientes ativos que saíram do próprio ritmo de compra. Registre quando o vendedor falar com eles: a barra abaixo mostra quanto do faturamento em jogo já tem contato.";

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
  const [sort, setSort] = useState<RiskSort>("risk");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const { overrides, unmark, clear } = useContactOverrides();

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const contact = useMutation<
    ChurnContact,
    Error,
    ContactMutationVariables,
    { previous: ChurnRiskList | undefined }
  >({
    mutationFn: ({ code }) => source.markContact(code),
    onMutate: async ({ code, queryKey }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ChurnRiskList>(queryKey);
      const optimisticAt = new Date().toISOString();
      queryClient.setQueryData<ChurnRiskList>(queryKey, (current) =>
        current
          ? {
              ...current,
              customers: current.customers.map((customer) =>
                customer.customerCode === code
                  ? { ...customer, contactedAt: optimisticAt }
                  : customer,
              ),
            }
          : current,
      );
      return { previous };
    },
    onSuccess: async (mark, { code, companyName, queryKey }) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<ChurnRiskList>(queryKey, (current) =>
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
      setToastMessage(`Contato registrado: ${companyName}.`);
    },
    onError: (_error, { code, queryKey }, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKey, context.previous);
      setErrorCode(code);
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const handleContact = (customer: ChurnRiskCustomer) => {
    // Unchecking is a local override: the portal has no endpoint to remove a contact.
    if (customer.contactedAt !== null) {
      unmark(customer.customerCode);
      return;
    }
    const serverContacted = list.data?.customers.some(
      (item) =>
        item.customerCode === customer.customerCode &&
        item.contactedAt !== null,
    );
    clear(customer.customerCode);
    if (serverContacted) return;
    if (inFlight.current) return;
    inFlight.current = true;
    setErrorCode(null);
    contact.mutate({
      code: customer.customerCode,
      companyName: customer.companyName,
      queryKey: options.queryKey,
    });
  };

  const customers = (list.data?.customers ?? []).map((customer) =>
    overrides[customer.customerCode]?.contacted === false &&
    customer.contactedAt !== null
      ? { ...customer, contactedAt: null }
      : customer,
  );
  const sellers = new Set(
    customers
      .map((customer) => customer.seller)
      .filter((name) => name.trim() !== ""),
  );
  const activeSeller = sellers.has(seller) ? seller : "";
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
      : (list.data?.counts ?? { high: 0, medium: 0 });
  const contactedCount = portfolio.filter(
    (customer) => customer.contactedAt !== null,
  ).length;
  const banded =
    band === "all"
      ? portfolio
      : portfolio.filter((customer) => customer.band === band);
  const visible = useMemo(
    () => sortRiskCustomers(banded, sort),
    [banded, sort],
  );

  const scoredOn = list.isError ? undefined : list.data?.scoredOn;
  const eyebrow = scoredOn
    ? `Ritmo de compra · calculado em ${formatCivilDayMonth(scoredOn)}`
    : "Ritmo de compra";

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow={eyebrow}
        title={navigation.atRiskCustomers.label}
        subtitle={PAGE_SUBTITLE}
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <QueryResult
        query={list}
        errorMessage="Não foi possível carregar os clientes em risco"
        retryLabel="Tentar de novo"
      >
        {(data) => (
          <>
            {data.source === "days_rule" ? (
              <p
                role="note"
                className="bg-warn-bg text-warn self-start rounded-md px-3 py-2 text-sm font-semibold"
              >
                Nota provisória: dias sem comprar
              </p>
            ) : null}
            <RevenueAtStakeCard customers={visible} />
            <ChurnRiskFilters
              customers={customers}
              role={role}
              seller={activeSeller}
              band={band}
              sort={sort}
              counts={counts}
              portfolioCount={portfolio.length}
              contactedCount={contactedCount}
              onSellerChange={setSeller}
              onBandChange={setBand}
              onSortChange={setSort}
            />
            {customers.length === 0 ? (
              <p className="text-ink-muted">
                Nenhum cliente em risco no momento.
              </p>
            ) : visible.length === 0 ? (
              <p className="text-ink-muted">
                Nenhum cliente em risco para os filtros selecionados.
              </p>
            ) : (
              <ChurnRiskTable
                customers={visible}
                role={role}
                pendingCode={
                  contact.isPending ? (contact.variables?.code ?? null) : null
                }
                errorCode={errorCode}
                onContact={handleContact}
                asOf={data.asOf}
              />
            )}
            {visible.length > 0 ? (
              <p className="text-ink-muted text-caption">
                Desmarcar vale só nesta tela (o portal ainda não registra a
                remoção).
              </p>
            ) : null}
          </>
        )}
      </QueryResult>
      <Toast message={toastMessage} onDismiss={dismissToast} />
    </div>
  );
}
