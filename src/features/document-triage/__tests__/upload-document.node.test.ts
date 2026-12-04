// @vitest-environment node
// jsdom and Node use different FormData and File realms, so the bytes on the
// wire are only provable here.
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import type { ApiClient } from "@/shared/lib/api/create-client";
import { server } from "@/shared/testing/msw/server";

import { uploadDocument } from "../api/upload-document";
import { apiOrigin, orderResult, triageUrl } from "./triage-fixtures";

function pdfFile() {
  return new File(["%PDF-1.4 example"], "pedido.pdf", {
    type: "application/pdf",
  });
}

describe("uploadDocument", () => {
  it("sends only the file, as multipart", async () => {
    const received: Request[] = [];
    server.use(
      http.post(triageUrl, ({ request }) => {
        received.push(request.clone());
        return HttpResponse.json(orderResult, { status: 201 });
      }),
    );

    const result = await uploadDocument(
      createApiClient({ baseUrl: apiOrigin }),
      pdfFile(),
    );

    expect(result.id).toBe(orderResult.id);
    expect(received).toHaveLength(1);
    expect(new URL(received[0].url).search).toBe("");
    expect(received[0].headers.get("Content-Type")).toMatch(
      /^multipart\/form-data; boundary=/,
    );
    const parts = [...(await received[0].formData()).entries()];
    expect(parts.map(([name]) => name)).toEqual(["file"]);
    const sent = parts[0][1] as File;
    expect(sent.name).toBe("pedido.pdf");
    await expect(sent.text()).resolves.toBe("%PDF-1.4 example");
  });

  it("waits up to 90 seconds for the analysis", async () => {
    const request = vi.fn().mockResolvedValue(orderResult);

    await uploadDocument({ request } as unknown as ApiClient, pdfFile());

    expect(request).toHaveBeenCalledWith(
      "api/v1/document-triage",
      expect.objectContaining({ method: "POST", timeoutMs: 90_000 }),
    );
  });
});
