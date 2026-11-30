import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";

export function CustomersPage({ role }: { role?: PortalRole }) {
  void role;
  return <PageHeading title={navigation.customers.label} />;
}
