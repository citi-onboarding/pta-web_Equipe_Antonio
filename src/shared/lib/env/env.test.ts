import { describe, expect, it } from "vitest";

import { env } from "./env";
import { parseEnvironment } from "./schema";

describe("environment", () => {
  it("uses safe public defaults", () => {
    expect(env.VITE_API_URL).toBe("http://localhost:3001");
    expect(env.VITE_SALES_DASHBOARD_SOURCE).toBe("example");
    expect(parseEnvironment({})).toEqual({
      VITE_APP_NAME: "DistriLux Portal",
      VITE_APP_URL: "http://localhost:5173",
      VITE_API_URL: "http://localhost:3001",
      VITE_SALES_DASHBOARD_SOURCE: "example",
    });
  });

  it("accepts explicit public values", () => {
    expect(
      parseEnvironment({
        VITE_APP_NAME: "Operations Console",
        VITE_APP_URL: "https://app.example.com",
        VITE_API_URL: "https://api.example.com",
        VITE_SALES_DASHBOARD_SOURCE: "api",
      }),
    ).toEqual({
      VITE_APP_NAME: "Operations Console",
      VITE_APP_URL: "https://app.example.com",
      VITE_API_URL: "https://api.example.com",
      VITE_SALES_DASHBOARD_SOURCE: "api",
    });
  });

  it("rejects invalid public values", () => {
    expect(() => parseEnvironment({ VITE_API_URL: "not-a-url" })).toThrow(
      "Invalid environment variables",
    );
  });

  it("rejects an unknown sales dashboard source, naming the setting", () => {
    expect(() =>
      parseEnvironment({ VITE_SALES_DASHBOARD_SOURCE: "real" }),
    ).toThrow("VITE_SALES_DASHBOARD_SOURCE");
  });
});
