import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { confirmContractProposal } from "../api/confirm-contract-proposal";
import { createContractProposal } from "../api/create-contract-proposal";
import { discardContractProposal } from "../api/discard-contract-proposal";
import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { getContractProposal } from "../api/get-contract-proposal";
import {
  confirmBody,
  confirmedContract,
  confirmUrl,
  contractTriageId,
  discardUrl,
  problem,
  withoutNotice,
  proposal,
  proposalId,
  proposalUrl,
  proposeUrl,
} from "./contract-proposal-fixtures";
import { apiOrigin } from "./triage-fixtures";

function client() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer token" }),
  });
}

type Seen = {
  method: string;
  path: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
};

async function see(request: Request): Promise<Seen> {
  return {
    method: request.method,
    path: new URL(request.url).pathname,
    authorization: request.headers.get("Authorization"),
    contentType: request.headers.get("Content-Type"),
    body: await request.text(),
  };
}

describe("contract proposal API calls", () => {
  it("requests a proposal for a triage with no body and the session token", async () => {
    const seen: Seen[] = [];
    server.use(
      http.post(proposeUrl, async ({ request }) => {
        seen.push(await see(request));
        return HttpResponse.json({ proposal }, { status: 201 });
      }),
    );

    const answer = await createContractProposal(client(), contractTriageId);

    expect(seen).toEqual([
      {
        method: "POST",
        path: `/api/v1/document-triage/${contractTriageId}/contract-proposal`,
        authorization: "Bearer token",
        contentType: null,
        body: "",
      },
    ]);
    expect(answer).toMatchObject({
      id: proposalId,
      triageDocumentId: contractTriageId,
      number: "CF-2026-090",
      endsOn: "2028-03-04",
      endsOnCalculated: true,
      noticeDays: 45,
      minimumMonthlyCents: 3000000,
      status: "pending",
    });
    expect(answer.evidence.number).toBe(
      "CONTRATO DE FORNECIMENTO Nº CF-2026-090",
    );
    expect(answer.evidence.endsOn).toBeNull();
  });

  it("encodes the ids it puts in a path", async () => {
    const paths: string[] = [];
    server.use(
      http.post(
        `${apiOrigin}/api/v1/document-triage/:id/contract-proposal`,
        ({ request }) => {
          paths.push(new URL(request.url).pathname);
          return HttpResponse.json({ proposal }, { status: 201 });
        },
      ),
      http.get(`${apiOrigin}/api/v1/contract-proposals/:id`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ proposal });
      }),
    );

    await createContractProposal(client(), "a/b?c");
    await getContractProposal(client(), "d/e?f");

    expect(paths).toEqual([
      "/api/v1/document-triage/a%2Fb%3Fc/contract-proposal",
      "/api/v1/contract-proposals/d%2Fe%3Ff",
    ]);
  });

  it("reads a proposal with the session token", async () => {
    const seen: Seen[] = [];
    server.use(
      http.get(proposalUrl, async ({ request }) => {
        seen.push(await see(request));
        return HttpResponse.json({ proposal });
      }),
    );

    const answer = await getContractProposal(client(), proposalId);

    expect(seen).toMatchObject([
      { method: "GET", authorization: "Bearer token", body: "" },
    ]);
    expect(answer.id).toBe(proposalId);
  });

  it("confirms with exactly the final fields as JSON", async () => {
    const seen: Seen[] = [];
    server.use(
      http.post(confirmUrl, async ({ request }) => {
        seen.push(await see(request));
        return HttpResponse.json(confirmedContract, { status: 201 });
      }),
    );

    const answer = await confirmContractProposal(
      client(),
      proposalId,
      confirmBody,
    );

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      method: "POST",
      path: `/api/v1/contract-proposals/${proposalId}/confirm`,
      authorization: "Bearer token",
      contentType: "application/json",
    });
    expect(JSON.parse(seen[0].body)).toStrictEqual(confirmBody);
    expect(answer.number).toBe("CF-2026-090");
  });

  it("leaves the notice out of the body when it is not given", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(confirmUrl, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(confirmedContract, { status: 201 });
      }),
    );
    const body = withoutNotice(confirmBody);

    await confirmContractProposal(client(), proposalId, body);

    expect(bodies).toStrictEqual([body]);
    expect(bodies[0]).not.toHaveProperty("noticeDays");
  });

  it("discards with no body and accepts the empty 204", async () => {
    const seen: Seen[] = [];
    server.use(
      http.post(discardUrl, async ({ request }) => {
        seen.push(await see(request));
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(
      discardContractProposal(client(), proposalId),
    ).resolves.toBeUndefined();

    expect(seen).toEqual([
      {
        method: "POST",
        path: `/api/v1/contract-proposals/${proposalId}/discard`,
        authorization: "Bearer token",
        contentType: null,
        body: "",
      },
    ]);
  });

  it.each([
    [
      "a proposal without its excerpts",
      () =>
        http.post(proposeUrl, () =>
          HttpResponse.json(
            { proposal: { ...proposal, evidence: undefined } },
            { status: 201 },
          ),
        ),
      () => createContractProposal(client(), contractTriageId),
    ],
    [
      "a proposal with an unknown status",
      () =>
        http.get(proposalUrl, () =>
          HttpResponse.json({ proposal: { ...proposal, status: "approved" } }),
        ),
      () => getContractProposal(client(), proposalId),
    ],
    [
      "a proposal with a date that is not a civil date",
      () =>
        http.get(proposalUrl, () =>
          HttpResponse.json({
            proposal: { ...proposal, startsOn: "05/03/2026" },
          }),
        ),
      () => getContractProposal(client(), proposalId),
    ],
    [
      "a proposal with cents that are not whole",
      () =>
        http.get(proposalUrl, () =>
          HttpResponse.json({
            proposal: { ...proposal, minimumMonthlyCents: 30000.5 },
          }),
        ),
      () => getContractProposal(client(), proposalId),
    ],
    [
      "a confirmation without the contract",
      () => http.post(confirmUrl, () => HttpResponse.json({}, { status: 201 })),
      () => confirmContractProposal(client(), proposalId, confirmBody),
    ],
    [
      "a discard that answers a body",
      () =>
        http.post(discardUrl, () =>
          HttpResponse.json({ discarded: true }, { status: 200 }),
        ),
      () => discardContractProposal(client(), proposalId),
    ],
  ])("treats %s as outside the contract", async (_name, handler, call) => {
    server.use(handler());

    await expect(call()).rejects.toBeInstanceOf(ApiContractError);
  });

  it("keeps the status and the problem of a refusal", async () => {
    server.use(
      http.post(confirmUrl, () =>
        HttpResponse.json(problem(422, "The end must be after the start."), {
          status: 422,
          headers: { "Content-Type": "application/problem+json" },
        }),
      ),
    );

    const promise = confirmContractProposal(client(), proposalId, confirmBody);

    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 422,
      body: { detail: "The end must be after the start." },
    });
  });

  it("is what the API triage source uses", async () => {
    const calls: string[] = [];
    server.use(
      http.post(proposeUrl, () => {
        calls.push("propose");
        return HttpResponse.json({ proposal }, { status: 201 });
      }),
      http.get(proposalUrl, () => {
        calls.push("read");
        return HttpResponse.json({ proposal });
      }),
      http.post(confirmUrl, () => {
        calls.push("confirm");
        return HttpResponse.json(confirmedContract, { status: 201 });
      }),
      http.post(discardUrl, () => {
        calls.push("discard");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const source = createApiDocumentTriageSource(client());

    await source.proposeContract(contractTriageId);
    await source.getContractProposal(proposalId);
    await source.confirmContractProposal(proposalId, confirmBody);
    await source.discardContractProposal(proposalId);

    expect(calls).toEqual(["propose", "read", "confirm", "discard"]);
  });
});
