import { http, HttpResponse } from "msw";
import type { HttpHandler } from "msw";

export const handlers: HttpHandler[] = [
  http.get(
    "http://localhost:3001/api/v1/orders/:id/import-lines",
    ({ params, request }) => {
      if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
        return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }
      return HttpResponse.json({ orderId: params.id, lines: [], review: null });
    },
  ),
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
  http.get("http://localhost:3001/api/v1/erp-sync/runs", ({ request }) => {
    if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
      return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({ items: [], page: 1, pageSize: 10, total: 0 });
  }),
  // The menu counts the finance queue for finance and the manager on every
  // page; a test that is about the queue serves its own answer.
  http.get("http://localhost:3001/api/v1/finance-queue", ({ request }) => {
    if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
      return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({ orders: [] });
  }),
  // The administrator lands on the list of users; a test that is about the
  // list serves its own answer.
  http.get("http://localhost:3001/api/v1/users", ({ request }) => {
    if (!request.headers.get("Authorization")?.startsWith("Bearer ")) {
      return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({ users: [] });
  }),
];
