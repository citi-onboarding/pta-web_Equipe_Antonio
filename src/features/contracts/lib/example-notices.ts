import {
  addDays,
  formatCivilDate,
  todayInRecife,
} from "@/shared/lib/civil-date";

import type { ContractNoticesRole, NoticesResponse } from "../types/notices";

/** Invented notice examples that follow the API's wording and response shape. */
export function getExampleNotices(
  role: ContractNoticesRole,
  now = Date.now(),
): Promise<NoticesResponse> {
  const asOf = todayInRecife(now);
  const overdueDate = addDays(asOf, -10);
  const noticeDate = addDays(asOf, 12);

  if (role === "SELLER") {
    return Promise.resolve({
      asOf,
      notices: [
        {
          kind: "contract_notice",
          title: "Prazo de aviso de contrato",
          detail: `Contrato EX-2025-060 de Obras Pitanga Ltda: avisar até ${formatCivilDate(noticeDate)}.`,
          referenceDate: noticeDate,
          link: "/clientes/EX-C-9001",
        },
      ],
    });
  }

  return Promise.resolve({
    asOf,
    notices: [
      {
        kind: "contract_notice_overdue",
        title: "Prazo de aviso vencido",
        detail: `Contrato EX-2025-044 de Iluminação Exemplo Ltda: o prazo de aviso venceu em ${formatCivilDate(overdueDate)}.`,
        referenceDate: overdueDate,
        link: "/contratos",
      },
      {
        kind: "contract_notice",
        title: "Prazo de aviso de contrato",
        detail: `Contrato EX-2025-052 de Comercial Fictícia ME: avisar até ${formatCivilDate(noticeDate)}.`,
        referenceDate: noticeDate,
        link: "/contratos",
      },
    ],
  });
}
