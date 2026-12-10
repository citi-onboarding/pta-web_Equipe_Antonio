import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const placeholder = "__API_ORIGIN__";

// Scheme, host and port only: nothing that could end the quoted header value
// or start another policy directive.
const safeOrigin = /^https?:\/\/[A-Za-z0-9.\-:[\]]+$/;

export function renderSecurityHeaders(template, apiUrl) {
  const { origin } = new URL(apiUrl);

  if (!safeOrigin.test(origin)) {
    throw new Error("VITE_API_URL has no origin usable in a security policy.");
  }
  if (!template.includes(placeholder)) {
    throw new Error(`The header template lacks ${placeholder}.`);
  }

  return template.replaceAll(placeholder, origin);
}

const scriptPath = fileURLToPath(import.meta.url);

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const templatePath = path.resolve(
    path.dirname(scriptPath),
    "../security-headers.conf",
  );
  const targets = process.argv.slice(2);

  if (targets.length !== 1 || path.resolve(targets[0]) === templatePath) {
    throw new Error("Pass one target file, other than the template.");
  }

  const rendered = renderSecurityHeaders(
    fs.readFileSync(templatePath, "utf8"),
    process.env.VITE_API_URL,
  );
  fs.writeFileSync(targets[0], rendered);
}
