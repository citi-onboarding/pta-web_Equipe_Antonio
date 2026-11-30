import { http, HttpResponse } from "msw";
import type { HttpHandler } from "msw";

export const handlers: HttpHandler[] = [
  http.get("http://localhost:3001/api/v1/erp-sync/status", ({ request }) => {
    if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
      return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({
      lastSucceededAt: null,
      lastAttemptAt: null,
      lastOutcome: null,
      lastFailureKind: null,
      cooldownUntil: null,
    });
  }),
];
