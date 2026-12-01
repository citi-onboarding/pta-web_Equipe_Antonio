import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
function readRoot(file: string): string {
  return fs.readFileSync(path.join(process.cwd(), file), "utf8");
}

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

interface VercelConfig {
  rewrites?: { source: string; destination: string }[];
  headers?: HeaderRule[];
}

const config = JSON.parse(readRoot("vercel.json")) as VercelConfig;

function headersFor(source: string): Map<string, string> {
  const rule = config.headers?.find((candidate) => candidate.source === source);
  return new Map(
    (rule?.headers ?? []).map(({ key, value }) => [key.toLowerCase(), value]),
  );
}

/** Splits a CSP header into directive name → source list. */
function parseCsp(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => Boolean(name))
      .map(([name, ...sources]) => [name.toLowerCase(), sources]),
  );
}

// The portal keeps its session token in sessionStorage (ADR-0002), so an
// injected script could read it. The CSP is the main defence: only scripts
// served by the portal itself may run.
describe("portal delivery on Vercel", () => {
  it("keeps the single-page application rewrite", () => {
    expect(config.rewrites).toContainEqual({
      source: "/(.*)",
      destination: "/index.html",
    });
  });

  describe("security headers on every response", () => {
    const headers = headersFor("/(.*)");
    const csp = parseCsp(headers.get("content-security-policy") ?? "");

    it("sends a content security policy", () => {
      expect(headers.has("content-security-policy")).toBe(true);
      expect(csp.get("default-src")).toEqual(["'self'"]);
      expect(csp.get("object-src")).toEqual(["'none'"]);
      expect(csp.get("base-uri")).toEqual(["'self'"]);
      expect(csp.get("form-action")).toEqual(["'self'"]);
      expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    });

    it("runs only scripts served by the portal", () => {
      expect(csp.get("script-src")).toEqual(["'self'"]);
    });

    it("allows no wildcard or inline source in any directive", () => {
      for (const [name, sources] of csp) {
        for (const forbidden of ["*", "'unsafe-inline'", "'unsafe-eval'"]) {
          expect(sources, `${name} must not allow ${forbidden}`).not.toContain(
            forbidden,
          );
        }
      }
    });

    // The exact list: a missing, misspelled, or extra origin must fail here,
    // not in the browser of a signed-in user.
    it("connects to the portal itself and to the DistriLux API only", () => {
      expect(csp.get("connect-src")).toEqual([
        "'self'",
        "https://distrilux-production.up.railway.app",
      ]);
    });

    it("sends the browser hardening headers", () => {
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("x-frame-options")).toBe("DENY");
      expect(headers.get("referrer-policy")).toBe(
        "strict-origin-when-cross-origin",
      );
      expect(headers.get("cross-origin-opener-policy")).toBe("same-origin");
      expect(headers.get("permissions-policy")).toMatch(/camera=\(\)/);
    });
  });

  it("caches hashed assets for a year and never caches the health file", () => {
    expect(headersFor("/assets/(.*)").get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(headersFor("/health.json").get("cache-control")).toBe("no-store");
  });

  // script-src 'self' blocks inline scripts, so the page must load its code
  // only from files.
  it("keeps index.html free of inline scripts", () => {
    const scripts = readRoot("index.html").match(/<script\b[^>]*>/gi) ?? [];

    for (const tag of scripts) {
      expect(tag, "script tag with a src").toMatch(/\ssrc=/);
    }
  });

  // Firefox applies style-src to an SVG shown through <img>, so a style
  // attribute or <style> element inside it is dropped and the shapes turn
  // black. Colors go in presentation attributes such as fill="#0A4FD6".
  it("keeps the SVG assets free of inline styles", () => {
    const svgs = ["src", "public"].flatMap((root) =>
      fs
        .readdirSync(path.join(process.cwd(), root), { recursive: true })
        .map(String)
        .filter((file) => file.endsWith(".svg"))
        .map((file) => path.join(root, file)),
    );

    expect(svgs.length).toBeGreaterThan(0);
    for (const file of svgs) {
      const svg = readRoot(file);
      expect(svg, `${file} style attribute`).not.toMatch(/\sstyle=/i);
      expect(svg, `${file} <style> element`).not.toMatch(/<style\b/i);
    }
  });
});
