// @vitest-environment node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { renderSecurityHeaders } from "../../scripts/render-security-headers.mjs";

const template = `add_header X "connect-src 'self' __API_ORIGIN__" always;`;
const script = path.join(process.cwd(), "scripts/render-security-headers.mjs");

describe("rendering the container's security headers", () => {
  it("writes only the origin of the API address", () => {
    expect(
      renderSecurityHeaders(
        template,
        "https://api.example.test:8443/base?q=1#x",
      ),
    ).toContain("connect-src 'self' https://api.example.test:8443\"");
  });

  it.each(["ftp://api.example.test", 'https://a"b.example.test'])(
    "refuses the API address %s",
    (url) => {
      expect(() => renderSecurityHeaders(template, url)).toThrow();
    },
  );

  it("refuses a host that could end the directive", () => {
    expect(() =>
      renderSecurityHeaders(template, "https://a;b.example.test"),
    ).toThrow();
  });

  it("refuses a template without the placeholder", () => {
    expect(() =>
      renderSecurityHeaders("add_header X y;", "https://api.example.test"),
    ).toThrow("__API_ORIGIN__");
  });

  describe("as a command", () => {
    let directory: string;

    beforeEach(() => {
      directory = fs.mkdtempSync(path.join(os.tmpdir(), "headers-"));
    });
    afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

    function run(args: string[], url = "https://api.example.test") {
      execFileSync(process.execPath, [script, ...args], {
        env: { ...process.env, VITE_API_URL: url },
        stdio: "pipe",
      });
    }

    it("renders the repository template into the target", () => {
      const target = path.join(directory, "out.conf");

      run([target]);

      const rendered = fs.readFileSync(target, "utf8");
      expect(rendered).toContain(
        "connect-src 'self' https://api.example.test;",
      );
      expect(rendered).not.toContain("__API_ORIGIN__");
    });

    it.each([
      ["no target", () => []],
      [
        "two targets",
        () => [path.join(directory, "a"), path.join(directory, "b")],
      ],
      ["the template as target", () => ["security-headers.conf"]],
    ])("refuses %s", (_name, args) => {
      const before = fs.existsSync("security-headers.conf")
        ? fs.readFileSync("security-headers.conf", "utf8")
        : null;

      expect(() => run(args())).toThrow();

      expect(fs.readdirSync(directory)).toEqual([]);
      if (before !== null) {
        expect(fs.readFileSync("security-headers.conf", "utf8")).toBe(before);
      }
    });

    it("leaves no file when the address is refused", () => {
      expect(() =>
        run([path.join(directory, "out.conf")], "ftp://api.example.test"),
      ).toThrow();

      expect(fs.readdirSync(directory)).toEqual([]);
    });
  });
});
