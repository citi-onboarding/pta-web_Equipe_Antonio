import { parseEnvironment } from "./schema";

export const env = parseEnvironment({
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
  VITE_APP_URL: import.meta.env.VITE_APP_URL,
  VITE_API_URL: import.meta.env.VITE_API_URL,
  VITE_ERP_SYNC_INTERVAL_MINUTES: import.meta.env
    .VITE_ERP_SYNC_INTERVAL_MINUTES,
  VITE_SALES_DASHBOARD_SOURCE: import.meta.env.VITE_SALES_DASHBOARD_SOURCE,
  VITE_CUSTOMER_LOOKUP_SOURCE: import.meta.env.VITE_CUSTOMER_LOOKUP_SOURCE,
  VITE_ORDERS_SOURCE: import.meta.env.VITE_ORDERS_SOURCE,
  VITE_TRIAGE_SOURCE: import.meta.env.VITE_TRIAGE_SOURCE,
  VITE_HISTORY_LOAD_SOURCE: import.meta.env.VITE_HISTORY_LOAD_SOURCE,
  VITE_CONTRACTS_SOURCE: import.meta.env.VITE_CONTRACTS_SOURCE,
  VITE_USERS_SOURCE: import.meta.env.VITE_USERS_SOURCE,
});
