import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { createApiDocumentTriageSource } from "../api/document-triage-source";
import { UploadForm } from "../components/upload-form";
import { SCAN_DURATION_MS } from "../lib/scan-duration";
import { apiOrigin, orderResult, triageUrl } from "./triage-fixtures";
import { orderPdf } from "./upload-files";

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

function renderForm() {
  const source = createApiDocumentTriageSource(
    createApiClient({ baseUrl: apiOrigin }),
  );
  const onUploaded = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <UploadForm source={source} onUploaded={onUploaded} />
    </QueryClientProvider>,
  );
  const user = userEvent.setup({
    applyAccept: false,
    advanceTimers: (ms) => vi.advanceTimersByTime(ms),
  });
  return { user, onUploaded };
}

async function send(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(screen.getByLabelText("Documento em PDF"), orderPdf());
  await user.click(screen.getByRole("button", { name: "Enviar" }));
}

describe("the scan animation minimum duration", () => {
  it("holds a quick answer until the bar is full, then proceeds", async () => {
    server.use(
      http.post(triageUrl, () =>
        HttpResponse.json(orderResult, { status: 201 }),
      ),
    );
    const { user, onUploaded } = renderForm();

    await send(user);
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SCAN_DURATION_MS - 500);
    });
    expect(onUploaded).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(onUploaded).toHaveBeenCalledWith(orderResult.id);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("stops the animation at once when the upload fails", async () => {
    server.use(http.post(triageUrl, () => HttpResponse.error()));
    const { user, onUploaded } = renderForm();

    await send(user);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(onUploaded).not.toHaveBeenCalled();
  });
});
