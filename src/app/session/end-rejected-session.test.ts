import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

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
});
