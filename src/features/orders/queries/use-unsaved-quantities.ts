import { useCallback, useState } from "react";

/** Which quantity fields differ from the quantity the server holds. */
export function useUnsavedQuantities() {
  const [codes, setCodes] = useState<ReadonlySet<string>>(new Set<string>());
  const mark = useCallback((code: string, unsaved: boolean) => {
    setCodes((current) => {
      if (current.has(code) === unsaved) return current;
      const next = new Set(current);
      if (unsaved) next.add(code);
      else next.delete(code);
      return next;
    });
  }, []);
  return { unsaved: codes.size > 0, mark };
}
