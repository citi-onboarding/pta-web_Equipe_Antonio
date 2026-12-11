import type {
  CustomerRecord,
  CustomerRecordFull,
} from "../types/customer-lookup";

/**
 * Whether the record shows the customer's standing: credit, overdue totals,
 * late payments and order blocks. A former seller sees only the titles of the
 * period they served, so every screen of the customer follows the ficha.
 */
export function showsAccountStanding(
  record: CustomerRecord,
): record is CustomerRecordFull {
  return record.access === "FULL";
}
