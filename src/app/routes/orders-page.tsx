import { PageHeading } from "@/shared/ui/page-heading";

import { navigation, navigationLabel } from "../navigation";
import type { PortalRole } from "../navigation";

export function OrdersPage({ role }: { role: PortalRole }) {
  return <PageHeading title={navigationLabel(navigation.orders, role)} />;
}
