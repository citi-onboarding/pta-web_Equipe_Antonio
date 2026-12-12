import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { churnRiskQueryOptions } from "@/features/churn-risk/queries/churn-risk-queries";
import type {
  ChurnContact,
  ChurnRiskList,
} from "@/features/churn-risk/types/churn-risk";
import { HistoryPoints } from "@/features/customer-history/components/history-points";
import {
  HistoryCreditCard,
  HistoryRiskCard,
  HistorySellerCard,
} from "@/features/customer-history/components/history-side-cards";
import { HistoryTimeline } from "@/features/customer-history/components/history-timeline";
import { OpenTitlesCard } from "@/features/customer-history/components/open-titles-card";
import { buildHistory } from "@/features/customer-history/lib/history";
import {
  historyOrigin,
  resolveBackTarget,
} from "@/features/customer-history/lib/history-actions";
import {
  CustomerErrorState,
  CustomerLoadingState,
  CustomerSampleNotice,
} from "@/features/customer-lookup/components/customer-search-states";
import { showsAccountStanding } from "@/features/customer-lookup/lib/customer-record-access";
import { customerStatusPresentation } from "@/features/customer-lookup/lib/customer-status-presentation";
import { customerRecordQueryOptions } from "@/features/customer-lookup/queries/customer-lookup-queries";
import { ApiError } from "@/shared/lib/api/errors";
import { formatCnpj } from "@/shared/lib/format-cnpj";
import { Eyebrow, PageHeading } from "@/shared/ui/page-heading";
import { BackLink } from "@/shared/ui/back-link";
import { StatusChip } from "@/shared/ui/status-chip";

import { useChurnRiskSource } from "../churn-risk-source";
import { useCustomerLookupSource } from "../customer-lookup-source";
import type { PortalRole } from "../navigation";
import { navigation } from "../navigation";

export function CustomerHistoryPage({
  role,
  userId,
}: {
  role: PortalRole;
  userId: string;
}) {
  const { code = "" } = useParams<{ code: string }>();
  const location = useLocation();
  const origin = historyOrigin(location.state);
  const fromRisk = origin === "risk";
  const source = useCustomerLookupSource(role);
  const churnRole = role === "SELLER" ? "SELLER" : "MANAGER";
  const churnSource = useChurnRiskSource(churnRole, userId);
  const cache = useQueryClient();
  const query = useQuery(customerRecordQueryOptions(source, code));
  const churnOptions = churnRiskQueryOptions(churnSource, churnRole, userId);
  const churn = useQuery({
    ...churnOptions,
    enabled: role === "SELLER" || role === "MANAGER",
    retry: false,
  });
  const contact = useMutation<ChurnContact, Error>({
    mutationFn: () => churnSource.markContact(code),
    onSuccess: (mark) => {
      cache.setQueryData<ChurnRiskList>(churnOptions.queryKey, (current) =>
        current
          ? {
              ...current,
              customers: current.customers.map((item) =>
                item.customerCode === code
                  ? { ...item, contactedAt: mark.contactedAt }
                  : item,
              ),
            }
          : current,
      );
    },
  });

  const record = query.isError ? undefined : query.data;
  const risk = churn.data?.customers.find((item) => item.customerCode === code);
  const history = useMemo(
    () =>
      record
        ? buildHistory(record.titles, record.asOf, risk?.lastPurchaseOn ?? null)
        : null,
    [record, risk?.lastPurchaseOn],
  );
  const profileHref = `${navigation.customers.path}/${encodeURIComponent(code)}`;

  const back = resolveBackTarget(location.state, code, {
    risk: navigation.atRiskCustomers.path,
    overdue: navigation.overdueCustomers.path,
    customers: navigation.customers.path,
  });

  if (!record || !history) {
    const notFound =
      query.error instanceof ApiError &&
      [400, 403, 404].includes(query.error.status);
    return (
      <div className="grid min-w-0 gap-4">
        {/* Loading or failed, the page keeps its way back. */}
        <BackLink to={back.to}>{back.label}</BackLink>
        <PageHeading title="Histórico do cliente" />
        {!query.isError ? (
          <CustomerLoadingState />
        ) : notFound ? (
          <p role="alert">Cliente não encontrado.</p>
        ) : (
          <CustomerErrorState onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }

  const status = customerStatusPresentation[record.status];
  // A former seller sees only what the ficha shows: no overdue total, badge
  // or late payments.
  const standing = showsAccountStanding(record);
  const overdue = standing && history.overdueCount > 0;
  const subtitle = [
    `CNPJ ${formatCnpj(record.cnpj)}`,
    record.segment,
    record.state,
    record.seller ? `carteira de ${record.seller}` : null,
  ].filter(Boolean);

  return (
    <div className="grid min-w-0 gap-6">
      {source.kind === "example" ? <CustomerSampleNotice /> : null}
      <header className="grid min-w-0 gap-3">
        <BackLink to={back.to}>{back.label}</BackLink>
        <Eyebrow>Histórico do cliente</Eyebrow>
        <nav aria-label="Navegação estrutural" className="text-ink-muted">
          <ol className="flex flex-wrap items-center gap-x-2">
            {fromRisk ? (
              <>
                <li>
                  <Link
                    to={navigation.dashboard.path}
                    className="text-azul underline underline-offset-4"
                  >
                    Painel
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    to={navigation.atRiskCustomers.path}
                    className="text-azul underline underline-offset-4"
                  >
                    Clientes em risco
                  </Link>
                </li>
              </>
            ) : origin === "overdue" ? (
              <li>
                <Link
                  to={navigation.overdueCustomers.path}
                  className="text-azul underline underline-offset-4"
                >
                  Clientes em atraso
                </Link>
              </li>
            ) : (
              <li>
                <Link
                  to={navigation.customers.path}
                  className="text-azul underline underline-offset-4"
                >
                  Clientes
                </Link>
              </li>
            )}
            <li aria-hidden="true">/</li>
            <li>
              <Link
                to={profileHref}
                className="text-azul underline underline-offset-4"
              >
                {record.companyName}
              </Link>
            </li>
          </ol>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={status.tone} label={status.label} />
          {risk ? (
            <StatusChip
              tone="warn"
              label={risk.band === "high" ? "Risco alto" : "Risco médio"}
            />
          ) : null}
          {overdue ? <StatusChip tone="bad" label="Em atraso" /> : null}
        </div>
        <h1 className="font-display text-record min-w-0 leading-tight font-extrabold break-words">
          {record.companyName}
        </h1>
        <p className="text-ink-muted break-words">{subtitle.join(" · ")}</p>
      </header>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <HistoryPoints history={history} showStanding={standing} />
          <HistoryTimeline history={history} />
          <OpenTitlesCard history={history} />
        </div>
        <aside
          aria-label="Crédito, responsável e risco"
          className="grid min-w-0 gap-4 lg:sticky lg:top-4"
        >
          {standing ? <HistoryCreditCard customer={record} /> : null}
          <HistorySellerCard
            seller={record.seller}
            company={record.companyName}
            daysSincePurchase={history.daysSincePurchase}
            overdueCents={standing ? history.overdueCents : 0}
            overdueCount={standing ? history.overdueCount : 0}
            contactedAt={risk ? risk.contactedAt : undefined}
            canMark={risk !== undefined}
            marking={contact.isPending}
            failed={contact.isError}
            onMark={() => contact.mutate()}
          />
          {risk && churn.data ? (
            <HistoryRiskCard risk={risk} scoredOn={churn.data.scoredOn} />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
