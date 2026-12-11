import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/** Vitest resolves its root to the repository root. */
function readRoot(file: string): string {
  return fs.readFileSync(path.join(process.cwd(), file), "utf8");
}

type Headers = Map<string, string>;

const locationBlock = /location\s+(?:=\s*)?(\S+)\s*\{([^{}]*)\}/g;

function addedHeaders(block: string): Headers {
  const directive =
    /add_header\s+([\w-]+)\s+(?:"([^"]*)"|'([^']*)'|([^\s;]+))(?:\s+always)?\s*;/g;
  return new Map(
    [...block.matchAll(directive)].map((match) => [
      match[1]!.toLowerCase(),
      match[2] ?? match[3] ?? match[4]!,
    ]),
  );
}

const includedPath = "/etc/nginx/security-headers.conf";

/** Drops comments, keeping a `#` that is part of a quoted value. */
function readNginx(file: string): string {
  return readRoot(file).replace(/("[^"]*"|'[^']*')|#.*$/gm, "$1");
}

// The image includes the header snippet; read it where nginx would.
const config = readNginx("nginx.conf").replaceAll(
  `include ${includedPath};`,
  () => readNginx("security-headers.conf"),
);
const serverHeaders = addedHeaders(config.replace(locationBlock, ""));

// nginx drops the inherited headers in a location that adds one of its own.
const locations = new Map(
  [...config.matchAll(locationBlock)].map((match) => {
    const own = addedHeaders(match[2]!);
    return [match[1]!, own.size > 0 ? own : serverHeaders];
  }),
);

/** Splits a CSP header into directive name → source list. */
function parseCsp(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => Boolean(name))
      .map(([name, ...sources]) => [name!.toLowerCase(), sources]),
  );
}

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

// The portal on Vercel already sends these; the container must match them.
const vercel = new Map(
  (JSON.parse(readRoot("vercel.json")) as VercelConfig).headers
    .find((rule) => rule.source === "/(.*)")!
    .headers.map(({ key, value }) => [key.toLowerCase(), value]),
);

function expectSameAsVercel(name: string) {
  return (headers: Headers) => expect(headers.get(name)).toBe(vercel.get(name));
}

const securityHeaders: [string, (headers: Headers) => void][] = [
  [
    "Content-Security-Policy",
    (headers) => {
      const csp = parseCsp(headers.get("content-security-policy") ?? "");
      const expected = parseCsp(vercel.get("content-security-policy")!);

      for (const sources of csp.values()) {
        for (const forbidden of ["*", "'unsafe-inline'", "'unsafe-eval'"]) {
          expect(sources).not.toContain(forbidden);
        }
      }

      // The image build writes the API origin in place of the placeholder.
      expect(csp.get("connect-src")).toEqual(["'self'", "__API_ORIGIN__"]);
      csp.delete("connect-src");
      expected.delete("connect-src");
      expect(Object.fromEntries(csp)).toEqual(Object.fromEntries(expected));
    },
  ],
  ["X-Content-Type-Options", expectSameAsVercel("x-content-type-options")],
  ["X-Frame-Options", expectSameAsVercel("x-frame-options")],
  ["Referrer-Policy", expectSameAsVercel("referrer-policy")],
  [
    "Strict-Transport-Security",
    // Not declared in vercel.json: any positive lifetime will do.
    (headers) =>
      expect(headers.get("strict-transport-security") ?? "").toMatch(
        /max-age=[1-9]\d*/,
      ),
  ],
  [
    "Cross-Origin-Opener-Policy",
    expectSameAsVercel("cross-origin-opener-policy"),
  ],
  ["Permissions-Policy", expectSameAsVercel("permissions-policy")],
];

describe("portal delivery on nginx", () => {
  it("caches hashed assets for a year and never caches the health file", () => {
    expect([...locations.keys()]).toEqual(["/health.json", "/assets/", "/"]);
    expect(locations.get("/assets/")!.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(locations.get("/health.json")!.get("cache-control")).toBe(
      "no-store",
    );
  });

  for (const [name, expectHeader] of securityHeaders) {
    it(`sends ${name} from every location`, () => {
      for (const headers of locations.values()) {
        expectHeader(headers);
      }
    });
  }

  it("keeps the headers on error responses", () => {
    const lines = readNginx("security-headers.conf").match(/add_header.*$/gm);

    expect(lines).toHaveLength(securityHeaders.length);
    for (const line of lines!) {
      expect(line).toMatch(/\salways;$/);
    }
  });

  it("builds the image with the snippet at the included path", () => {
    const dockerfile = readRoot("Dockerfile");

    expect(dockerfile).toContain(
      "RUN node scripts/render-security-headers.mjs /app/security-headers.rendered.conf",
    );
    expect(dockerfile).toContain(
      `COPY --from=builder /app/security-headers.rendered.conf ${includedPath}`,
    );
  });
});
