import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import {
  QueryResult,
  SampleDataNotice,
} from "@/features/sales-dashboard/components/data-states";
import { MonthDetail } from "@/features/sales-dashboard/components/month-detail";
import { MonthlyRevenueChart } from "@/features/sales-dashboard/components/monthly-revenue-chart";
import { OverdueCustomersTable } from "@/features/sales-dashboard/components/overdue-customers-table";
import { TabPanel, Tabs } from "@/features/sales-dashboard/components/tabs";
import { WeekNavigation } from "@/features/sales-dashboard/components/week-navigation";
import {
  RevenueBreakdowns,
  RevenueCards,
} from "@/features/sales-dashboard/components/weekly-revenue-view";
import {
  isNotCovered,
  isWeekNotCovered,
} from "@/features/sales-dashboard/lib/week-coverage";
import {
  monthDetailQueryOptions,
  monthlyRevenueQueryOptions,
  overdueCustomersQueryOptions,
  weeklyRevenueQueryOptions,
} from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { addDays, formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { useSalesDashboardSource } from "../sales-dashboard-source";

const tabs = [
  { id: "week", label: "Semana" },
  { id: "overdue", label: "Clientes em atraso" },
  { id: "monthly", label: "Evolução mensal" },
] as const;

type TabId = (typeof tabs)[number]["id"];

/** `weekStart` undefined means the last closed week, as the API decides. */
type WeekSelection = { weekStart?: CivilDate; latest?: CivilDate };

export function DashboardPage() {
  const source = useSalesDashboardSource();
  const idPrefix = useId();
  const [tab, setTab] = useState<TabId>("week");
  const [selection, setSelection] = useState<WeekSelection>({});
  const [selectedMonth, setSelectedMonth] = useState<string>();
  const weekly = useQuery(
    weeklyRevenueQueryOptions(source, selection.weekStart),
  );
  const overdue = useQuery(overdueCustomersQueryOptions(source, "all"));
  const monthly = useQuery({
    ...monthlyRevenueQueryOptions(source),
    enabled: tab === "monthly",
  });
  const selectedEntry = monthly.isError
    ? undefined
    : monthly.data?.months.find(
        ({ month, totalCents }) =>
          month === selectedMonth && totalCents !== null,
      );
  const detail = useQuery({
    ...monthDetailQueryOptions(source, selectedEntry?.month),
    enabled: tab === "monthly" && selectedEntry !== undefined,
  });
  // The source's answer for the selected week decides how far back to go:
  // a week without data stops Semana anterior, with no fixed date here.
  const notCovered = weekly.isError && isWeekNotCovered(weekly.error);

  const shownWeekStart = selection.weekStart ?? weekly.data?.week.start;
  // Without a selection, the latest answer is the authority: a week that
  // closes while the page is open becomes the new limit of Próxima semana.
  const latest = selection.weekStart
    ? selection.latest
    : (weekly.data?.week.start ?? selection.latest);

  function goToPreviousWeek() {
    if (!shownWeekStart) return;
    setSelection({ weekStart: addDays(shownWeekStart, -7), latest });
  }

  function goToNextWeek() {
    if (!selection.weekStart) return;
    const next = addDays(selection.weekStart, 7);
    setSelection({ weekStart: next === latest ? undefined : next, latest });
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeading title={navigation.dashboard.label} />
      {source.kind === "example" ? <SampleDataNotice /> : null}
      {/* Today's position, outside the week tabs: the API counts overdue
          customers on the current date, whatever week is selected. */}
      <Card title="Clientes em atraso hoje" className="sm:max-w-sm">
        <QueryResult query={overdue}>
          {(list) => (
            <>
              <p className="text-2xl font-semibold tabular-nums">
                {list.customers.length}
              </p>
              <p className="text-ink-muted mt-1 text-sm">
                Posição em {formatCivilDate(list.asOf)}
              </p>
            </>
          )}
        </QueryResult>
      </Card>
      <div>
        <Tabs
          label="Painel do comercial"
          idPrefix={idPrefix}
          tabs={tabs}
          selected={tab}
          onSelect={setTab}
        />
        <TabPanel idPrefix={idPrefix} id="week" selected={tab === "week"}>
          <div className="flex flex-col gap-4">
            <WeekNavigation
              weekStart={
                weekly.isError && !notCovered ? undefined : shownWeekStart
              }
              previousDisabled={!shownWeekStart || notCovered}
              nextDisabled={
                !selection.weekStart || selection.weekStart === latest
              }
              onPrevious={goToPreviousWeek}
              onNext={goToNextWeek}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <QueryResult
                query={weekly}
                noData={notCovered}
                stateClassName="sm:col-span-2"
              >
                {(revenue) => <RevenueCards revenue={revenue} />}
              </QueryResult>
            </div>
            {weekly.data && !weekly.isError ? (
              <RevenueBreakdowns revenue={weekly.data} />
            ) : null}
          </div>
        </TabPanel>
        <TabPanel idPrefix={idPrefix} id="overdue" selected={tab === "overdue"}>
          <QueryResult query={overdue}>
            {(list) => <OverdueCustomersTable overdue={list} showSeller />}
          </QueryResult>
        </TabPanel>
        <TabPanel idPrefix={idPrefix} id="monthly" selected={tab === "monthly"}>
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
        </TabPanel>
      </div>
    </div>
  );
}
