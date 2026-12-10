import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";

import { createContractProposal } from "../api/create-contract-proposal";
import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { ProposeContractAction } from "../components/propose-contract-action";
import { contractTriageId, proposal } from "./contract-proposal-fixtures";
import { apiOrigin } from "./triage-fixtures";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// A server that answers the proposal after `ms`, or never; aborts behave as
// in real fetch.
function slowFetch(ms: number | null) {
  return vi.fn<typeof fetch>().mockImplementation((_input, init) => {
    return new Promise((resolve, reject) => {
      if (ms !== null) {
        setTimeout(
          () => resolve(Response.json({ proposal }, { status: 201 })),
          ms,
        );
      }
      init?.signal?.addEventListener(
        "abort",
        () => reject(init.signal?.reason),
        { once: true },
      );
    });
  });
}

// The client keeps its 10 s default: only the proposal may wait longer.
function slowClient(fetch: typeof globalThis.fetch) {
  return createApiClient({ baseUrl: apiOrigin, fetch });
}

function proposeThroughAction(ms: number | null) {
  const onProposed = vi.fn();
  const fetch = slowFetch(ms);
  const source = createApiDocumentTriageSource(slowClient(fetch));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ProposeContractAction
        source={source}
        triageId={contractTriageId}
        onProposed={onProposed}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Propor cadastro" }));
  return { onProposed, fetch };
}

function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("a slow contract proposal", () => {
  it("accepts an answer after 60 seconds", async () => {
    const { onProposed } = proposeThroughAction(60_000);

    await advance(60_000);
    await advance(0);

    expect(onProposed).toHaveBeenCalledWith(
      expect.objectContaining({ id: proposal.id }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // The API gives the model up to 120 s; the browser must not give up first.
  it("accepts an answer after 100 seconds", async () => {
    const { onProposed, fetch } = proposeThroughAction(100_000);

    await advance(100_000);
    await advance(0);

    expect(onProposed).toHaveBeenCalledWith(
      expect.objectContaining({ id: proposal.id }),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("gives up after 130 seconds with one request", async () => {
    const { onProposed, fetch } = proposeThroughAction(null);

    await advance(129_999);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await advance(1);
    // The query cache notifies React on a timer that a fake clock runs 1 ms on.
    await advance(1);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "A leitura pode ainda estar em andamento. Espere um pouco e clique de novo: a proposta pronta abre sem nova leitura.",
    );
    expect(onProposed).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("times out the request itself at 130 seconds", async () => {
    const fetch = slowFetch(null);
    let settled = false;
    const rejected = expect(
      createContractProposal(slowClient(fetch), contractTriageId).finally(
        () => {
          settled = true;
        },
      ),
    ).rejects.toHaveProperty("name", "TimeoutError");

    await vi.advanceTimersByTimeAsync(129_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await rejected;
    expect(fetch).toHaveBeenCalledOnce();
  });
});
