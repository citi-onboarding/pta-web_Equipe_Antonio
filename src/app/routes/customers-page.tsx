import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";

export function CustomersPage() {
  return <PageHeading title={navigation.customers.label} />;
}
