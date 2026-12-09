import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { MonthDetail } from "@/features/sales-dashboard/components/month-detail";
import { MonthlyRevenueChart } from "@/features/sales-dashboard/components/monthly-revenue-chart";
import {
  OverdueCustomersSummary,
  OverdueCustomersTable,
} from "@/features/sales-dashboard/components/overdue-customers-table";
import {
  SalesAnalysisDetails,
  SalesAnalysisSummary,
} from "@/features/sales-dashboard/components/sales-analysis";
import { WeeklyChart } from "@/features/sales-dashboard/components/weekly-chart";
import { bandPosition } from "@/features/sales-dashboard/lib/normal-band";
import type {
  BandPosition,
  NormalBand,
} from "@/features/sales-dashboard/lib/normal-band";
import {
  isNotCovered,
  isWeekNotCovered,
} from "@/features/sales-dashboard/lib/week-coverage";
import {
  customerCount,
  weekRangeLabel,
} from "@/features/sales-dashboard/lib/week-label";
import { CHART_WEEKS } from "@/features/sales-dashboard/lib/week-series";
import { formatWeeklyChange } from "@/features/sales-dashboard/lib/weekly-change";
import {
  monthDetailQueryOptions,
  monthlyRevenueQueryOptions,
  overdueCustomersQueryOptions,
  weeklyRevenueQueryOptions,
} from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import {
  useWeeklyChart,
  weekRequestStart,
} from "@/features/sales-dashboard/queries/use-weekly-chart";
import type {
  OverdueCustomers,
  WeeklyRevenue,
} from "@/features/sales-dashboard/types/sales-dashboard";
import { addDays, formatCivilLongDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { useRecifeDate, useRecifeGreeting } from "@/shared/lib/use-recife-date";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { Card } from "@/shared/ui/card";
import { Modal } from "@/shared/ui/modal";
import { PageHeading } from "@/shared/ui/page-heading";
import { SectionHeading } from "@/shared/ui/section-heading";
import { StatusChip } from "@/shared/ui/status-chip";
import type { StatusTone } from "@/shared/ui/status-chip";

import { useCustomerLookupSource } from "../customer-lookup-source";
import { openMattersSubtitle } from "../dashboard/agenda";
import {
  AgendaCardContent,
  AgendaWindowContent,
} from "../dashboard/agenda-panel";
import type { MatterWithSeller } from "../dashboard/agenda-panel";
import { TalkToSeller, WeeklySummary } from "../dashboard/message-windows";
import { useDashboardAgenda } from "../dashboard/use-dashboard-agenda";
import { weeklySummaryText } from "../dashboard/weekly-summary";
import type { PortalRole } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

const bandLabels: Record<BandPosition, { label: string; tone: StatusTone }> = {
  below: { label: "Abaixo do normal", tone: "warn" },
  within: { label: "Dentro do normal", tone: "neutral" },
  above: { label: "Acima do normal", tone: "ok" },
};

type WindowName = "analysis" | "overdue" | "agenda" | "summary";

/** The selected week's answer, with a week without data told apart. */
function WeekResult({
  query,
  children,
}: {
  query: UseQueryResult<WeeklyRevenue>;
  children: (revenue: WeeklyRevenue) => ReactNode;
}) {
  return (
    <QueryResult
      query={query}
      noData={query.isError && isWeekNotCovered(query.error)}
    >
      {children}
    </QueryResult>
  );
}

function RevenueIndicator({
  query,
  weekStart,
  band,
}: {
  query: UseQueryResult<WeeklyRevenue>;
  weekStart?: CivilDate;
  band?: NormalBand;
}) {
  return (
    <Card
      quietTitle
      title={
        weekStart
          ? `Faturamento · semana de ${weekRangeLabel(weekStart)}`
          : "Faturamento da semana"
      }
    >
      <WeekResult query={query}>
        {(revenue) => {
          const change = formatWeeklyChange(
            revenue.totalCents,
            revenue.previousTotalCents,
          );
          const position = band
            ? bandLabels[bandPosition(band, revenue.totalCents)]
            : undefined;
          return (
            <div className="flex flex-col items-start gap-2">
              <p className="font-display text-figure font-bold tabular-nums">
                {formatCents(revenue.totalCents)}
              </p>
              {change ? (
                <p className="text-ink-muted text-sm tabular-nums">
                  {`${change} sobre a semana anterior (${formatCents(
                    revenue.previousTotalCents,
                  )})`}
                </p>
              ) : null}
              {position ? (
                <StatusChip tone={position.tone} label={position.label} />
              ) : null}
            </div>
          );
        }}
      </WeekResult>
    </Card>
  );
}

function OverdueIndicator({
  query,
  onOpen,
  cardRef,
}: {
  query: UseQueryResult<OverdueCustomers>;
  onOpen: () => void;
  cardRef: RefObject<HTMLElement | null>;
}) {
  return (
    <Card quietTitle title="Hoje · em atraso" ref={cardRef}>
      <QueryResult query={query}>
        {(overdue) => {
          const count = overdue.customers.length;
          const total = overdue.customers.reduce(
            (sum, customer) => sum + customer.overdueCents,
            0,
          );
          return (
            <div className="flex flex-col items-start gap-2">
              <p className="font-display text-figure font-bold tabular-nums">
                {customerCount(count)}
              </p>
              {count > 0 ? (
                <>
                  <p className="text-ink-muted text-sm tabular-nums">
                    {`${formatCents(total)} vencidos`}
                  </p>
                  <Button variant="link" onClick={onOpen}>
                    Ver lista
                  </Button>
                </>
              ) : null}
            </div>
          );
        }}
      </QueryResult>
    </Card>
  );
}

/** The filled pill at the foot of a details card, as in the prototype. */
function SeeAll({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="mt-4 flex justify-center">
      <Button size="sm" className="rounded-full" onClick={onOpen}>
        Ver tudo
      </Button>
    </div>
  );
}

function MonthlySection({
  source,
}: {
  source: ReturnType<typeof useSalesDashboardSource>;
}) {
  const headingId = useId();
  const [selectedMonth, setSelectedMonth] = useState<string>();
  const monthly = useQuery(monthlyRevenueQueryOptions(source));
  const selectedEntry = monthly.isError
    ? undefined
    : monthly.data?.months.find(
        ({ month, totalCents }) =>
          month === selectedMonth && totalCents !== null,
      );
  const detail = useQuery({
    ...monthDetailQueryOptions(source, selectedEntry?.month),
    enabled: selectedEntry !== undefined,
  });

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <SectionHeading id={headingId} title="Evolução mensal" />
      <QueryResult
        query={monthly}
        errorMessage="Não foi possível carregar a evolução mensal"
        retryLabel="Tentar de novo"
      >
        {(revenue) => (
          <div className="flex flex-col gap-4">
            <MonthlyRevenueChart
              revenue={revenue}
              selectedMonth={selectedEntry?.month}
              onSelect={setSelectedMonth}
            />
            <div aria-live="polite">
              {selectedEntry ? (
                <QueryResult
                  query={detail}
                  noData={detail.isError && isNotCovered(detail.error)}
                  noDataMessage="Sem dados para este mês"
                  errorMessage="Não foi possível carregar o detalhe do mês"
                  retryLabel="Tentar de novo"
                >
                  {(monthDetail) => (
                    <MonthDetail
                      detail={monthDetail}
                      partial={
                        revenue.currentMonthPartial &&
                        monthDetail.month === revenue.currentMonth
                      }
                      previousYearCents={selectedEntry.previousYearCents}
                    />
                  )}
                </QueryResult>
              ) : (
                <p className="text-ink-muted">
                  Escolha um mês para ver o detalhe.
                </p>
              )}
            </div>
          </div>
        )}
      </QueryResult>
    </section>
  );
}

export function DashboardPage({ role }: { role: PortalRole }) {
  const source = useSalesDashboardSource();
  const today = useRecifeDate();
  const greeting = useRecifeGreeting();
  const detailsHeadingId = useId();
  const [offset, setOffset] = useState(0);
  const [chosenWeek, setChosenWeek] = useState<CivilDate>();
  const [openWindow, setOpenWindow] = useState<WindowName>();
  const analysisCard = useRef<HTMLElement>(null);
  const agendaCard = useRef<HTMLElement>(null);
  const [talkTo, setTalkTo] = useState<MatterWithSeller>();
  const overdueCard = useRef<HTMLElement>(null);
  const overdueIndicator = useRef<HTMLElement>(null);
  // The overdue window grows from the control's card that opened it.
  const [overdueOpener, setOverdueOpener] = useState<"card" | "indicator">(
    "card",
  );

  const chart = useWeeklyChart(source, offset);
  // A chosen week outside the window (a newer week closed while the page
  // was open) gives way to the window's newest week.
  const selectedWeek =
    chosenWeek &&
    chart.newestWeek &&
    chosenWeek <= chart.newestWeek &&
    chosenWeek > addDays(chart.newestWeek, -7 * CHART_WEEKS)
      ? chosenWeek
      : chart.newestWeek;
  // The newest week of the first window shares the request without weekStart.
  const selected = useQuery(
    weeklyRevenueQueryOptions(
      source,
      selectedWeek && weekRequestStart(selectedWeek, chart.latestWeek),
    ),
  );
  const overdue = useQuery(overdueCustomersQueryOptions(source, "all"));
  const band = chart.status === "ready" ? chart.band : undefined;
  const revenue = selected.isError ? undefined : selected.data;
  const overdueList = overdue.isError ? undefined : overdue.data;
  const agenda = useDashboardAgenda(role, source, overdue);
  const recordLinks = useCustomerLookupSource(role).kind === source.kind;
  // Every matter counts, shown or not; only the shown ones can be handled.
  const openMatters =
    agenda.status === "ready"
      ? agenda.total -
        agenda.matters.filter((matter) =>
          agenda.handled.has(matter.customerCode),
        ).length
      : 0;
  const selectedRevenue =
    revenue && selectedWeek
      ? {
          start: selectedWeek,
          revenue,
          band: band ? bandPosition(band, revenue.totalCents) : undefined,
        }
      : undefined;

  function moveWindow(by: number) {
    setOffset((current) => Math.max(0, current + by));
    setChosenWeek(undefined);
  }

  function openOverdue(opener: "card" | "indicator") {
    setOverdueOpener(opener);
    setOpenWindow("overdue");
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeading
        eyebrow={formatCivilLongDate(today)}
        title={greeting}
        subtitle={openMattersSubtitle(openMatters)}
        action={
          selectedRevenue ? (
            <Button onClick={() => setOpenWindow("summary")}>
              <Icon name="copy" />
              Resumo da semana
            </Button>
          ) : undefined
        }
      />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      <WeeklyChart
        chart={chart}
        selectedWeek={selectedWeek}
        onSelect={setChosenWeek}
        canGoNewer={offset > 0}
        onOlder={() => moveWindow(1)}
        onNewer={() => moveWindow(-1)}
      />
      {/* Today's overdue position does not follow the selected week: the API
          counts it on the current date. */}
      <div className="grid gap-4 md:grid-cols-2">
        <RevenueIndicator
          query={selected}
          weekStart={selectedWeek}
          band={band}
        />
        <OverdueIndicator
          query={overdue}
          cardRef={overdueIndicator}
          onOpen={() => openOverdue("indicator")}
        />
      </div>
      <section
        aria-labelledby={detailsHeadingId}
        className="flex flex-col gap-4"
      >
        <SectionHeading id={detailsHeadingId} title="Detalhes da semana" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card title="Pautas da semana" headingLevel={3} ref={agendaCard}>
            <AgendaCardContent
              agenda={agenda}
              onSeeAll={() => setOpenWindow("agenda")}
            />
          </Card>
          <Card title="Análise de vendas" headingLevel={3} ref={analysisCard}>
            <WeekResult query={selected}>
              {(weekRevenue) =>
                selectedWeek ? (
                  <SalesAnalysisSummary
                    revenue={weekRevenue}
                    weekStart={selectedWeek}
                  />
                ) : null
              }
            </WeekResult>
            {revenue && selectedWeek ? (
              <SeeAll onOpen={() => setOpenWindow("analysis")} />
            ) : null}
          </Card>
          <Card title="Clientes em atraso" headingLevel={3} ref={overdueCard}>
            <QueryResult query={overdue}>
              {(list) => <OverdueCustomersSummary overdue={list} />}
            </QueryResult>
            {overdueList && overdueList.customers.length > 0 ? (
              <SeeAll onOpen={() => openOverdue("card")} />
            ) : null}
          </Card>
        </div>
      </section>
      <MonthlySection source={source} />
      <Modal
        title="Análise de vendas"
        open={openWindow === "analysis"}
        origin={analysisCard}
        onClose={() => setOpenWindow(undefined)}
      >
        {revenue && selectedWeek ? (
          <SalesAnalysisDetails
            key={selectedWeek}
            revenue={revenue}
            weekStart={selectedWeek}
          />
        ) : (
          <WeekResult query={selected}>{() => null}</WeekResult>
        )}
      </Modal>
      <Modal
        title="Pautas da semana"
        open={openWindow === "agenda"}
        origin={agendaCard}
        onClose={() => setOpenWindow(undefined)}
      >
        <AgendaWindowContent
          agenda={agenda}
          onTalk={setTalkTo}
          recordLinks={recordLinks}
        />
      </Modal>
      <Modal
        title={talkTo ? `Mensagem para ${talkTo.seller}` : "Mensagem"}
        open={talkTo !== undefined}
        onClose={() => setTalkTo(undefined)}
      >
        {talkTo ? (
          <TalkToSeller
            key={talkTo.customerCode}
            matter={talkTo}
            onCancel={() => setTalkTo(undefined)}
          />
        ) : null}
      </Modal>
      <Modal
        title="Resumo da semana"
        open={openWindow === "summary"}
        onClose={() => setOpenWindow(undefined)}
      >
        <WeeklySummary
          initialText={weeklySummaryText({
            week: selectedRevenue,
            overdue: overdueList,
            matterCount: agenda.status === "ready" ? agenda.total : undefined,
          })}
          onCancel={() => setOpenWindow(undefined)}
        />
      </Modal>
      <Modal
        title="Clientes em atraso"
        open={openWindow === "overdue"}
        origin={overdueOpener === "card" ? overdueCard : overdueIndicator}
        onClose={() => setOpenWindow(undefined)}
      >
        <QueryResult query={overdue}>
          {(list) => <OverdueCustomersTable overdue={list} />}
        </QueryResult>
      </Modal>
    </div>
  );
}
