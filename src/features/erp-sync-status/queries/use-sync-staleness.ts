import { useCallback, useSyncExternalStore } from "react";

const oneHour = 60 * 60_000;
const maximumTimeout = 2 ** 31 - 1;

export function useSyncStaleness(timestamp: number | null) {
  const staleAt = timestamp === null ? null : timestamp + oneHour + 1;
  const getSnapshot = useCallback(
    () => staleAt !== null && Date.now() >= staleAt,
    [staleAt],
  );
  const subscribe = useCallback(
    (notify: () => void) => {
      if (staleAt === null) return () => {};
      const expiresAt = staleAt;
      let timeout: ReturnType<typeof setTimeout> | undefined;

      function refresh() {
        clearTimeout(timeout);
        const remaining = expiresAt - Date.now();
        if (remaining > 0) {
          timeout = setTimeout(refresh, Math.min(remaining, maximumTimeout));
        }
        notify();
      }

      refresh();
      document.addEventListener("visibilitychange", refresh);
      return () => {
        clearTimeout(timeout);
        document.removeEventListener("visibilitychange", refresh);
      };
    },
    [staleAt],
  );

  return useSyncExternalStore(subscribe, getSnapshot);
}
