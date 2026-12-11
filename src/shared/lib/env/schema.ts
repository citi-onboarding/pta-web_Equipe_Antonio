import { z } from "zod";

/**
 * Minutes between ERP synchronization rounds started by the back-end
 * scheduler. Only whole minutes up to one day are accepted, so a value typed in
 * seconds (3600) fails instead of hiding late rounds for days.
 */
const syncIntervalMinutes = z
  .string()
  .regex(/^[1-9]\d*$/, "Use a positive whole number of minutes.")
  .transform(Number)
  .pipe(
    z
      .number()
      .max(
        1440,
        "Use a positive whole number of minutes, up to 1440 (one day).",
      ),
  )
  .default(60);

// `new URL("http://[::1]").hostname` keeps the brackets.
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

// No URL.canParse: this runs in the browser when the page loads, and the build
// target includes Safari 16.4 and Chrome 111, which do not have it.
function isEncryptedOrLocal(value: string): boolean {
  try {
    const { protocol, hostname } = new URL(value);
    return (
      protocol === "https:" ||
      (protocol === "http:" && localHosts.has(hostname))
    );
  } catch {
    return false;
  }
}

// The session token travels in every API request.
const apiUrl = z
  .string()
  .refine(
    isEncryptedOrLocal,
    "Use an https:// address; http:// is accepted only for localhost, 127.0.0.1 and [::1].",
  )
  .default("http://localhost:3001");

export const envSchema = z.object({
  VITE_APP_NAME: z.string().trim().min(1).default("DistriLux"),
  VITE_APP_URL: z.url().default("http://localhost:5173"),
  VITE_API_URL: apiUrl,
  VITE_ERP_SYNC_INTERVAL_MINUTES: syncIntervalMinutes,
  VITE_SALES_DASHBOARD_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_CHURN_RISK_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_CUSTOMER_LOOKUP_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_ORDERS_SOURCE: z.enum(["example", "api"]).default("api"),
  VITE_TRIAGE_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_HISTORY_LOAD_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_CONTRACTS_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_NOTICES_SOURCE: z.enum(["example", "api"]).default("example"),
  VITE_USERS_SOURCE: z.enum(["example", "api"]).default("api"),
  VITE_MONITORING_METRICS_SOURCE: z.enum(["example", "api"]).default("example"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv<TSchema extends z.ZodType>(
  schema: TSchema,
  values: unknown,
): z.output<TSchema> {
  const result = schema.safeParse(values);

  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}

export function parseEnvironment(values: unknown): Env {
  return parseEnv(envSchema, values);
}
