import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import {
  createApiContractsSource,
  createExampleContractsSource,
} from "../api/contracts-source";
import { getContracts } from "../api/get-contracts";
import { createApiNoticesSource } from "../api/notices-source";
import { getNotices } from "../api/get-notices";

const apiOrigin = "http://localhost:3001";
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const noticesUrl = `${apiOrigin}/api/v1/notices`;

// Shape of `ContractList` in pta-back S2-15 (`contracts.schemas.ts`, develop 8223132).
const contractList = {
  asOf: "2026-12-04",
  contracts: [
    {
      number: "CT-2",
      customer: { code: "C-0002", companyName: "Customer Two Ltd" },
      endsOn: "2027-01-01",
      noticeDeadline: "2026-12-02",
      situation: "notice_overdue",
      hasAmendment: true,
    },
    {
      number: "CT-1",
      customer: { code: "C-0001", companyName: "Customer One Ltd" },
      endsOn: "2027-03-31",
      noticeDeadline: "2027-03-01",
      situation: "on_track",
      hasAmendment: false,
    },
  ],
};

const noticeEnvelope = {
  asOf: "2026-12-04",
  notices: [
    {
      kind: "contract_notice_overdue",
      title: "Prazo de aviso vencido",
      detail:
        "Contrato EX-2026-044 de Iluminação Exemplo Ltda: venceu em 30/11/2026.",
      referenceDate: "2026-11-30",
      link: "/contratos",
    },
    {
      kind: "order_waiting_finance",
      title: "Pedido aguardando financeiro",
      detail: "Pedido EX-P-1 aguarda análise.",
      referenceDate: "2026-12-02",
      link: "/fila-do-financeiro",
    },
    {
      kind: "contract_notice",
      title: "Prazo de aviso de contrato",
      detail: "Contrato EX-2026-052: avisar até 16/12/2026.",
      referenceDate: "2026-12-16",
      link: "/contratos",
    },
    {
      kind: "future_notice_kind",
      title: "Outro aviso",
      detail: "Tipo futuro.",
      referenceDate: "2026-12-01",
      link: "/contratos",
    },
  ],
};

type Received = { url: string; authorization: string | null };

const client = () =>
  createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer session-token-1" }),
  });

function answerWith(body: unknown, received: Received[] = []) {
  server.use(
    http.get(contractsUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(body as never);
    }),
  );
  return received;
}

function answerNoticesWith(body: unknown, received: Received[] = []) {
  server.use(
    http.get(noticesUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(body as never);
    }),
  );
  return received;
}

const requested: string[] = [];
const onRequest = ({ request }: { request: Request }) => {
  requested.push(request.url);
};

afterEach(() => {
  server.events.removeListener("request:start", onRequest);
  requested.length = 0;
});

describe("getContracts", () => {
  it("reads the contracts route on the API origin with the session token", async () => {
    const received = answerWith(contractList);

    await expect(getContracts(client())).resolves.toEqual(contractList);
    expect(received).toEqual([
      { url: contractsUrl, authorization: "Bearer session-token-1" },
    ]);
  });

  it("accepts an empty list", async () => {
    answerWith({ asOf: "2026-12-04", contracts: [] });

    await expect(getContracts(client())).resolves.toEqual({
      asOf: "2026-12-04",
      contracts: [],
    });
  });

  it("accepts an automatically renewed situation from the API", async () => {
    const renewed = {
      ...contractList.contracts[0],
      situation: "renewed_automatically",
    };
    answerWith({ ...contractList, contracts: [renewed] });

    await expect(getContracts(client())).resolves.toEqual({
      ...contractList,
      contracts: [renewed],
    });
  });

  it("reports a server error as an API error with its status", async () => {
    server.use(
      http.get(contractsUrl, () => HttpResponse.json({}, { status: 500 })),
    );

    const failure = await getContracts(client()).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(500);
  });

  const [first, second] = contractList.contracts;
  it.each([
    ["an unknown situation", { ...first, situation: "ok" }],
    ["a situation in another case", { ...first, situation: "ON_TRACK" }],
    [
      "a notice deadline as dd/mm/aaaa",
      { ...first, noticeDeadline: "02/12/2026" },
    ],
    [
      "an end of validity with a time",
      { ...first, endsOn: "2027-01-01T00:00:00Z" },
    ],
    ["a missing amendment flag", { ...first, hasAmendment: undefined }],
    ["a missing company name", { ...first, customer: { code: "C-0002" } }],
  ])("rejects a contract with %s", async (_case, contract) => {
    answerWith({ ...contractList, contracts: [contract, second] });

    await expect(getContracts(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("rejects a reference date that is not a civil date", async () => {
    answerWith({ ...contractList, asOf: "2026-12-04T03:00:00Z" });

    await expect(getContracts(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});

describe("contracts sources", () => {
  it("the API source reads the protected route", async () => {
    const received = answerWith(contractList);
    const source = createApiContractsSource(client());

    expect(source.kind).toBe("api");
    await expect(source.getContracts()).resolves.toEqual(contractList);
    expect(received).toHaveLength(1);
  });

  it("the sample source answers without any request", async () => {
    server.events.on("request:start", onRequest);
    // Friday 2026-12-04 12:00 in Recife.
    const source = createExampleContractsSource(() =>
      Date.UTC(2026, 11, 4, 15, 0),
    );

    expect(source.kind).toBe("example");
    const list = await source.getContracts();

    expect(list.asOf).toBe("2026-12-04");
    expect(list.contracts.length).toBeGreaterThan(0);
    expect(requested).toEqual([]);
  });
});

describe("getNotices", () => {
  it("reads the protected route and keeps only contract kinds in server order", async () => {
    const received = answerNoticesWith(noticeEnvelope);
    const apiClient = client();

    await expect(getNotices(apiClient)).resolves.toEqual({
      asOf: "2026-12-04",
      notices: [noticeEnvelope.notices[0], noticeEnvelope.notices[2]],
    });
    expect(received).toEqual([
      { url: noticesUrl, authorization: "Bearer session-token-1" },
    ]);
  });

  it.each([
    ["a non-envelope body", []],
    [
      "a blank detail",
      {
        ...noticeEnvelope,
        notices: [{ ...noticeEnvelope.notices[0], detail: " " }],
      },
    ],
    [
      "an impossible reference date",
      {
        ...noticeEnvelope,
        notices: [
          { ...noticeEnvelope.notices[0], referenceDate: "2026-02-30" },
        ],
      },
    ],
  ])("rejects %s", async (_description, body) => {
    answerNoticesWith(body);

    await expect(getNotices(client())).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe("API notices source", () => {
  it("exposes API notices without falling back to samples", async () => {
    answerNoticesWith({
      ...noticeEnvelope,
      notices: [noticeEnvelope.notices[0]],
    });
    const source = createApiNoticesSource(client());

    expect(source.kind).toBe("api");
    await expect(source.getNotices()).resolves.toEqual({
      asOf: noticeEnvelope.asOf,
      notices: [noticeEnvelope.notices[0]],
    });
  });
});
