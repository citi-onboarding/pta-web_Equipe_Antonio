import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { rememberSend } from "@/features/orders/lib/send-memory";
import {
  readSessionToken,
  writeSessionToken,
} from "@/shared/lib/session-token";

import { endRejectedSession } from "./end-rejected-session";

afterEach(() => sessionStorage.clear());

describe("rejected session cleanup", () => {
  it("discards the token before cache removal and navigates only once for repeated rejection", () => {
    const client = new QueryClient();
    client.setQueryData(["private", "customer"], { name: "Example customer" });
    writeSessionToken("test-token");
    const removalTokens: (string | null)[] = [];
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (event.type === "removed") removalTokens.push(readSessionToken());
    });
    const navigate = vi.fn(() => {
      expect(readSessionToken()).toBeNull();
      expect(client.getQueryCache().getAll()).toEqual([]);
    });

    try {
      endRejectedSession({ queryClient: client, navigate });
      endRejectedSession({ queryClient: client, navigate });
      expect(removalTokens).toEqual([null]);
      expect(navigate).toHaveBeenCalledExactlyOnceWith("/entrar", {
        replace: true,
      });
    } finally {
      unsubscribe();
    }
  });

  it("forgets the order sends of the rejected session", () => {
    const client = new QueryClient();
    writeSessionToken("test-token");
    rememberSend(
      client,
      "0f104afd-213b-4d73-a857-d24f8c047f7a",
      "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
      { status: "DRAFT", history: 1, refusals: 0 },
    );
    expect(sessionStorage.getItem("distrilux-order-sends")).not.toBeNull();

    endRejectedSession({ queryClient: client, navigate: vi.fn() });

    expect(sessionStorage.getItem("distrilux-order-sends")).toBeNull();
  });
});
