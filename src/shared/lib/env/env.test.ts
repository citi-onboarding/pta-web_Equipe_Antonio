import { afterEach, describe, expect, it, vi } from "vitest";

import { env } from "./env";
import { parseEnvironment } from "./schema";

describe("environment", () => {
  it("uses safe public defaults", () => {
    expect(env.VITE_API_URL).toBe("http://localhost:3001");
    expect(env.VITE_ERP_SYNC_INTERVAL_MINUTES).toBe(60);
    expect(env.VITE_SALES_DASHBOARD_SOURCE).toBe("example");
    expect(env.VITE_CHURN_RISK_SOURCE).toBe("example");
    expect(env.VITE_ORDERS_SOURCE).toBe("api");
    expect(parseEnvironment({})).toEqual({
      VITE_APP_NAME: "DistriLux",
      VITE_APP_URL: "http://localhost:5173",
      VITE_API_URL: "http://localhost:3001",
      VITE_ERP_SYNC_INTERVAL_MINUTES: 60,
      VITE_SALES_DASHBOARD_SOURCE: "example",
      VITE_CHURN_RISK_SOURCE: "example",
      VITE_CUSTOMER_LOOKUP_SOURCE: "example",
      VITE_ORDERS_SOURCE: "api",
      VITE_TRIAGE_SOURCE: "example",
      VITE_HISTORY_LOAD_SOURCE: "example",
      VITE_CONTRACTS_SOURCE: "example",
      VITE_NOTICES_SOURCE: "example",
      VITE_USERS_SOURCE: "api",
      VITE_MONITORING_METRICS_SOURCE: "example",
    });
  });

  it("accepts explicit public values", () => {
    expect(
      parseEnvironment({
        VITE_APP_NAME: "Operations Console",
        VITE_APP_URL: "https://app.example.com",
        VITE_API_URL: "https://api.example.com",
        VITE_ERP_SYNC_INTERVAL_MINUTES: "30",
        VITE_SALES_DASHBOARD_SOURCE: "api",
        VITE_CHURN_RISK_SOURCE: "api",
        VITE_CUSTOMER_LOOKUP_SOURCE: "api",
        VITE_ORDERS_SOURCE: "example",
        VITE_TRIAGE_SOURCE: "api",
        VITE_HISTORY_LOAD_SOURCE: "api",
        VITE_CONTRACTS_SOURCE: "api",
        VITE_NOTICES_SOURCE: "api",
        VITE_USERS_SOURCE: "example",
        VITE_MONITORING_METRICS_SOURCE: "api",
      }),
    ).toEqual({
      VITE_APP_NAME: "Operations Console",
      VITE_APP_URL: "https://app.example.com",
      VITE_API_URL: "https://api.example.com",
      VITE_ERP_SYNC_INTERVAL_MINUTES: 30,
      VITE_SALES_DASHBOARD_SOURCE: "api",
      VITE_CHURN_RISK_SOURCE: "api",
      VITE_CUSTOMER_LOOKUP_SOURCE: "api",
      VITE_ORDERS_SOURCE: "example",
      VITE_TRIAGE_SOURCE: "api",
      VITE_HISTORY_LOAD_SOURCE: "api",
      VITE_CONTRACTS_SOURCE: "api",
      VITE_NOTICES_SOURCE: "api",
      VITE_USERS_SOURCE: "example",
      VITE_MONITORING_METRICS_SOURCE: "api",
    });
  });

  it("rejects invalid public values", () => {
    expect(() => parseEnvironment({ VITE_API_URL: "not-a-url" })).toThrow(
      "Invalid environment variables",
    );
  });

  it.each([
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://[::1]:3001",
    "https://api.example.test",
  ])("accepts the API address %s", (url) => {
    expect(parseEnvironment({ VITE_API_URL: url }).VITE_API_URL).toBe(url);
  });

  // The schema runs in the browser when the page loads. Safari 16.4 and
  // Chrome 111, the oldest browsers of the build target, have no
  // URL.canParse; the portal must still open there.
  it("checks the API address in a browser without URL.canParse", () => {
    class LegacyUrl extends URL {}
    Object.defineProperty(LegacyUrl, "canParse", { value: undefined });
    vi.stubGlobal("URL", LegacyUrl);

    try {
      expect(
        parseEnvironment({ VITE_API_URL: "https://api.example.test" })
          .VITE_API_URL,
      ).toBe("https://api.example.test");
      expect(() =>
        parseEnvironment({ VITE_API_URL: "http://api.example.test" }),
      ).toThrow("Use an https:// address");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    "http://api.example.test",
    "http://192.168.0.10:3001",
    "http://localhost.example.test",
    "ftp://localhost",
    "localhost:3001",
  ])("rejects the API address %s, saying what to use", (url) => {
    expect(() => parseEnvironment({ VITE_API_URL: url })).toThrow(
      "Use an https:// address",
    );
  });

  it("rejects an unknown churn risk source", () => {
    expect(() =>
      parseEnvironment({ VITE_CHURN_RISK_SOURCE: "unmarked" }),
    ).toThrow("VITE_CHURN_RISK_SOURCE");
  });

  it.each(["1", "360", "1440"])(
    "reads the ERP sync interval %s as whole minutes",
    (minutes) => {
      expect(
        parseEnvironment({ VITE_ERP_SYNC_INTERVAL_MINUTES: minutes })
          .VITE_ERP_SYNC_INTERVAL_MINUTES,
      ).toBe(Number(minutes));
    },
  );

  // Like VITE_API_URL, an invalid value stops the portal at page load instead
  // of silently using the default. "3600" catches seconds typed as minutes.
  it.each([
    "",
    "0",
    "-30",
    "1.5",
    "30min",
    " 60",
    "1e2",
    "0x3c",
    "1441",
    "3600",
  ])("rejects the ERP sync interval %j", (minutes) => {
    expect(() =>
      parseEnvironment({ VITE_ERP_SYNC_INTERVAL_MINUTES: minutes }),
    ).toThrow("Invalid environment variables");
  });

  // A value above one day, such as seconds typed as minutes, says what to type.
  it.each(["1441", "3600"])(
    "rejects the ERP sync interval %s with the whole-minutes message",
    (minutes) => {
      expect(() =>
        parseEnvironment({ VITE_ERP_SYNC_INTERVAL_MINUTES: minutes }),
      ).toThrow(
        "Use a positive whole number of minutes, up to 1440 (one day).",
      );
    },
  );

  it("rejects an unknown sales dashboard source, naming the setting", () => {
    expect(() =>
      parseEnvironment({ VITE_SALES_DASHBOARD_SOURCE: "real" }),
    ).toThrow("VITE_SALES_DASHBOARD_SOURCE");
  });

  it("defaults customer lookup to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_CUSTOMER_LOOKUP_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_CUSTOMER_LOOKUP_SOURCE", "example");
  });

  it.each(["example", "api"])(
    "accepts the customer lookup source %s",
    (source) => {
      expect(
        parseEnvironment({ VITE_CUSTOMER_LOOKUP_SOURCE: source }),
      ).toHaveProperty("VITE_CUSTOMER_LOOKUP_SOURCE", source);
    },
  );

  it.each(["real", "", "API"])(
    "rejects the customer lookup source %j, naming the setting",
    (source) => {
      expect(() =>
        parseEnvironment({ VITE_CUSTOMER_LOOKUP_SOURCE: source }),
      ).toThrow("VITE_CUSTOMER_LOOKUP_SOURCE");
    },
  );

  it.each(["example", "api"])("accepts orders source %s", (source) => {
    expect(parseEnvironment({ VITE_ORDERS_SOURCE: source })).toHaveProperty(
      "VITE_ORDERS_SOURCE",
      source,
    );
  });

  it.each(["real", "", "API"])("rejects orders source %j", (source) => {
    expect(() => parseEnvironment({ VITE_ORDERS_SOURCE: source })).toThrow(
      "VITE_ORDERS_SOURCE",
    );
  });

  it("defaults the contracts list to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_CONTRACTS_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_CONTRACTS_SOURCE", "example");
  });

  it.each(["example", "api"])("accepts the contracts source %s", (source) => {
    expect(parseEnvironment({ VITE_CONTRACTS_SOURCE: source })).toHaveProperty(
      "VITE_CONTRACTS_SOURCE",
      source,
    );
  });

  it.each(["real", "", "API"])(
    "rejects the contracts source %j, naming the setting",
    (source) => {
      expect(() => parseEnvironment({ VITE_CONTRACTS_SOURCE: source })).toThrow(
        "VITE_CONTRACTS_SOURCE",
      );
    },
  );

  it("defaults contract notices to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_NOTICES_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_NOTICES_SOURCE", "example");
  });

  it.each(["example", "api"])(
    "accepts contract notices source %s",
    (source) => {
      expect(parseEnvironment({ VITE_NOTICES_SOURCE: source })).toHaveProperty(
        "VITE_NOTICES_SOURCE",
        source,
      );
    },
  );

  it.each(["real", "", "API"])(
    "rejects contract notices source %j, naming the setting",
    (source) => {
      expect(() => parseEnvironment({ VITE_NOTICES_SOURCE: source })).toThrow(
        "VITE_NOTICES_SOURCE",
      );
    },
  );

  it("defaults document triage to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_TRIAGE_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_TRIAGE_SOURCE", "example");
  });

  it.each(["example", "api"])(
    "accepts the document triage source %s",
    (source) => {
      expect(parseEnvironment({ VITE_TRIAGE_SOURCE: source })).toHaveProperty(
        "VITE_TRIAGE_SOURCE",
        source,
      );
    },
  );

  it.each(["real", "", "API"])(
    "rejects the document triage source %j, naming the setting",
    (source) => {
      expect(() => parseEnvironment({ VITE_TRIAGE_SOURCE: source })).toThrow(
        "VITE_TRIAGE_SOURCE",
      );
    },
  );
});

describe("history load source", () => {
  it("defaults to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_HISTORY_LOAD_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_HISTORY_LOAD_SOURCE", "example");
  });

  it.each(["example", "api"])("accepts %s", (source) => {
    expect(
      parseEnvironment({ VITE_HISTORY_LOAD_SOURCE: source }),
    ).toHaveProperty("VITE_HISTORY_LOAD_SOURCE", source);
  });

  it("rejects an unknown value, naming the setting", () => {
    expect(() =>
      parseEnvironment({ VITE_HISTORY_LOAD_SOURCE: "real" }),
    ).toThrow("VITE_HISTORY_LOAD_SOURCE");
  });
});

describe("build settings", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // env.ts lists each variable by hand: one it misses always takes the default,
  // so a build set to "api" would still show the examples.
  const sources = Object.entries(parseEnvironment({})).filter(([name]) =>
    name.endsWith("_SOURCE"),
  );

  it.each(sources)("reads %s from the build", async (name, fallback) => {
    const chosen = fallback === "api" ? "example" : "api";
    vi.stubEnv(name, chosen);
    vi.resetModules();

    const reloaded = await import("./env");

    expect(reloaded.env).toHaveProperty(name, chosen);
  });
});

describe("users source", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("defaults to the API", () => {
    expect(parseEnvironment({})).toHaveProperty("VITE_USERS_SOURCE", "api");
    expect(env).toHaveProperty("VITE_USERS_SOURCE", "api");
  });

  // env.ts lists each variable by hand: one it misses always takes the default.
  it("reads the build setting", async () => {
    vi.stubEnv("VITE_USERS_SOURCE", "example");
    vi.resetModules();

    const reloaded = await import("./env");

    expect(reloaded.env).toHaveProperty("VITE_USERS_SOURCE", "example");
  });

  it.each(["real", "", "API"])("rejects %j, naming the setting", (source) => {
    expect(() => parseEnvironment({ VITE_USERS_SOURCE: source })).toThrow(
      "VITE_USERS_SOURCE",
    );
  });
});

describe("monitoring metrics source", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("defaults to labelled examples", () => {
    expect(parseEnvironment({})).toHaveProperty(
      "VITE_MONITORING_METRICS_SOURCE",
      "example",
    );
    expect(env).toHaveProperty("VITE_MONITORING_METRICS_SOURCE", "example");
  });

  // env.ts lists each variable by hand: one it misses always takes the default.
  it("reads the build setting", async () => {
    vi.stubEnv("VITE_MONITORING_METRICS_SOURCE", "api");
    vi.resetModules();

    const reloaded = await import("./env");

    expect(reloaded.env).toHaveProperty(
      "VITE_MONITORING_METRICS_SOURCE",
      "api",
    );
  });

  it.each(["real", "", "API"])("rejects %j, naming the setting", (source) => {
    expect(() =>
      parseEnvironment({ VITE_MONITORING_METRICS_SOURCE: source }),
    ).toThrow("VITE_MONITORING_METRICS_SOURCE");
  });
});
