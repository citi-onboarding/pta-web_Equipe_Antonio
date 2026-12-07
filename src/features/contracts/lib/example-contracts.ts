import { addDays, todayInRecife } from "@/shared/lib/civil-date";

import type { ContractList, ContractSituation } from "../types/contracts";

/*
 * Sample contracts shown while VITE_CONTRACTS_SOURCE is `example`. Names,
 * codes and numbers are invented: no DistriLux customer or contract. Dates
 * move with today in Recife, and each offset keeps its situation true to
 * RN-11 (30-day warning window), far from every boundary.
 */
const samples: readonly {
  number: string;
  code: string;
  companyName: string;
  noticeInDays: number;
  noticeDays: number;
  situation: ContractSituation;
  autoRenewal: boolean;
  hasAmendment: boolean;
}[] = [
  {
    number: "EX-2025-018",
    code: "EX-C18",
    companyName: "Projetos Demonstrativos Ltda",
    noticeInDays: -85,
    noticeDays: 30,
    situation: "renewed_automatically",
    autoRenewal: true,
    hasAmendment: false,
  },
  {
    number: "EX-2025-031",
    code: "EX-C31",
    companyName: "Construtora Amostra S.A.",
    noticeInDays: -45,
    noticeDays: 30,
    situation: "expired",
    autoRenewal: false,
    hasAmendment: false,
  },
  {
    number: "EX-2025-044",
    code: "EX-C44",
    companyName: "Iluminação Exemplo Ltda",
    noticeInDays: -10,
    noticeDays: 30,
    situation: "notice_overdue",
    autoRenewal: false,
    hasAmendment: false,
  },
  {
    number: "EX-2025-052",
    code: "EX-C52",
    companyName: "Comercial Fictícia ME",
    noticeInDays: 12,
    noticeDays: 30,
    situation: "notify_by",
    autoRenewal: false,
    hasAmendment: true,
  },
  {
    number: "EX-2026-007",
    code: "EX-C07",
    companyName: "Materiais Modelo Ltda",
    noticeInDays: 95,
    noticeDays: 60,
    situation: "on_track",
    autoRenewal: false,
    hasAmendment: false,
  },
];

/** Sample contracts in the shape and order of `GET /api/v1/contracts`. */
export function getExampleContracts(now = Date.now()): Promise<ContractList> {
  const asOf = todayInRecife(now);
  return Promise.resolve({
    asOf,
    contracts: samples.map((sample) => {
      const noticeDeadline = addDays(asOf, sample.noticeInDays);
      return {
        number: sample.number,
        customer: { code: sample.code, companyName: sample.companyName },
        endsOn: addDays(noticeDeadline, sample.noticeDays),
        noticeDeadline,
        situation: sample.situation,
        hasAmendment: sample.hasAmendment,
      };
    }),
  });
}
