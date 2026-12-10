import type { ContractNoticesRole } from "../types/notices";

/** Keeps notices inside portal routes that the current role can open. */
export function noticeDestination(
  link: string,
  role: ContractNoticesRole,
): string | null {
  if (link === "/contratos") {
    return role === "MANAGER" ? link : null;
  }

  const customerPath = /^\/clientes(?:\/([^/?#\\]+))?$/.exec(link);
  if (!customerPath) return null;

  const customerCode = customerPath[1];
  if (customerCode) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(customerCode);
    } catch {
      return null;
    }
    if (
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      encodeURIComponent(decoded) !== customerCode
    ) {
      return null;
    }
  }

  return link;
}
