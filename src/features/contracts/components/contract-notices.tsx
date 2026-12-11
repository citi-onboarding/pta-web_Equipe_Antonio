import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Button } from "@/shared/ui/button";
import { SampleNotice } from "@/shared/ui/sample-notice";
import { StatusChip } from "@/shared/ui/status-chip";

import type { NoticesSource } from "../api/notices-source";
import { noticesQueryOptions } from "../queries/contracts-queries";
import type { ContractNoticesRole } from "../types/notices";
import { noticeDestination } from "../lib/notice-destination";

function heading(count: number) {
  return count === 1
    ? "1 contrato pede aviso"
    : `${count} contratos pedem aviso`;
}

export function ContractNotices({
  source,
  role,
}: {
  source: NoticesSource;
  role: ContractNoticesRole;
}) {
  const query = useQuery(noticesQueryOptions(source));

  if (query.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">Não foi possível carregar os avisos</p>
        <Button
          variant="secondary"
          size="sm"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }

  if (!query.data || query.data.notices.length === 0) {
    return null;
  }

  const headingId = "contract-notices-heading";

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="font-display text-ink text-xl font-bold">
        {heading(query.data.notices.length)}
      </h2>
      {source.kind === "example" ? (
        <SampleNotice>
          Avisos inventados · os avisos reais ainda não estão ligados.
        </SampleNotice>
      ) : null}
      <ul className="flex flex-col gap-2">
        {query.data.notices.map((notice, index) => {
          const destination = noticeDestination(notice.link, role);
          const tone =
            notice.kind === "contract_notice_overdue" ? "bad" : "warn";

          return (
            <li
              key={`${notice.kind}-${notice.referenceDate}-${index}`}
              className="border-line-forte bg-surface-raised flex flex-wrap items-center gap-2 rounded-md border p-3"
            >
              <StatusChip label={notice.title} tone={tone} />
              {destination ? (
                <Link
                  className="text-ink underline underline-offset-2"
                  to={destination}
                >
                  {notice.detail}
                </Link>
              ) : (
                <span className="text-ink">{notice.detail}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
