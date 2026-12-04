import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { uploadDocument } from "../api/upload-document";
import { UploadForm } from "../components/upload-form";
import { apiOrigin, orderResult } from "./triage-fixtures";
import { orderPdf } from "./upload-files";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// A server that answers after `ms`, or never; aborts behave as in real fetch.
function slowFetch(ms: number | null) {
  return vi.fn<typeof fetch>().mockImplementation(
    (_input, init) =>
      new Promise((resolve, reject) => {
        if (ms !== null) {
          setTimeout(
            () => resolve(Response.json(orderResult, { status: 201 })),
            ms,
          );
        }
        init?.signal?.addEventListener(
          "abort",
          () => reject(init.signal?.reason),
          { once: true },
        );
      }),
  );
}

// The client keeps its 10 s default: only the upload may wait longer.
function slowClient(ms: number | null) {
  return createApiClient({ baseUrl: apiOrigin, fetch: slowFetch(ms) });
}

function sendThroughForm(ms: number | null) {
  const onUploaded = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <UploadForm
        source={createApiDocumentTriageSource(slowClient(ms))}
        onUploaded={onUploaded}
      />
    </QueryClientProvider>,
  );
  const input = screen.getByLabelText("Documento em PDF");
  fireEvent.change(input, { target: { files: [orderPdf()] } });
  fireEvent.submit(input.closest("form") as HTMLFormElement);
  return onUploaded;
}

function advance(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("a slow analysis", () => {
  it("accepts an answer after 60 seconds", async () => {
    const onUploaded = sendThroughForm(60_000);

    await advance(60_000);
    await advance(0);

    expect(onUploaded).toHaveBeenCalledWith(orderResult.id);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("gives up after 90 seconds without guessing", async () => {
    const onUploaded = sendThroughForm(null);

    await advance(89_999);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await advance(1);
    // The query cache notifies React on a timer that a fake clock runs 1 ms on.
    await advance(1);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível confirmar o envio. Confira a lista antes de enviar de novo.",
    );
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("times out the request itself at 90 seconds", async () => {
    const rejected = expect(
      uploadDocument(slowClient(null), orderPdf()),
    ).rejects.toHaveProperty("name", "TimeoutError");

    await vi.advanceTimersByTimeAsync(90_000);

    await rejected;
  });
});
