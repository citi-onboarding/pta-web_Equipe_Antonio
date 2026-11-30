import type { CustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import type { PortalRole } from "./navigation";

export function useCustomerLookupSource(
  role: PortalRole,
): CustomerLookupSource {
  void role;
  throw new Error("Customer lookup source is not implemented.");
}
