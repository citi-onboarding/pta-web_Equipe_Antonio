import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Button } from "@/shared/ui/button";
import { SampleNotice } from "@/shared/ui/sample-notice";
import { StatusChip } from "@/shared/ui/status-chip";

import type { NoticesSource } from "../api/notices-source";
import { noticesQueryOptions } from "../queries/contracts-queries";
import type { ContractNoticesRole } from "../types/notices";
import { noticeDestination } from "../lib/notice-destination";

// Past this many, the strip folds so that the table stays within reach.
const COLLAPSED_COUNT = 3;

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
  const [expanded, setExpanded] = useState(false);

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

  const all = query.data.notices;
  const rows = expanded ? all : all.slice(0, COLLAPSED_COUNT);

  return (
    <section aria-labelledby={headingId} className="ct-notices">
      <header className="ct-notices-head">
        <h2 id={headingId} className="ct-notices-title">
          {heading(all.length)}
        </h2>
        {all.length > COLLAPSED_COUNT ? (
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded
              ? "Mostrar menos avisos"
              : `Mostrar todos os ${all.length} avisos`}
          </Button>
        ) : null}
      </header>
      {source.kind === "example" ? (
        <SampleNotice>
          Avisos inventados · os avisos reais ainda não estão ligados.
        </SampleNotice>
      ) : null}
      <ul className="ct-notices-list">
        {rows.map((notice, index) => {
          const destination = noticeDestination(notice.link, role);
          const tone =
            notice.kind === "contract_notice_overdue" ? "bad" : "warn";

          return (
            <li
              key={`${notice.kind}-${notice.referenceDate}-${index}`}
              className="ct-notice"
            >
              <StatusChip label={notice.title} tone={tone} />
              {destination ? (
                <Link
                  className="ct-notice-text hover:text-azul"
                  to={destination}
                >
                  {notice.detail}
                </Link>
              ) : (
                <span className="ct-notice-text">{notice.detail}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
