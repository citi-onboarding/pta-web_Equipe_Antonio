import "@/shared/lib/configure-zod";
import "@fontsource/saira/500.css";
import "@fontsource/saira/600.css";
import "@fontsource/saira/700.css";
import "@fontsource/saira/800.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/app";
import { env } from "@/shared/lib/env/env";
import { applyStoredTheme } from "@/shared/lib/theme";
import "@/shared/styles/globals.css";

const root = document.querySelector<HTMLDivElement>("#root");

if (!root) {
  throw new Error("The application root element was not found.");
}

applyStoredTheme();
document.title = env.VITE_APP_NAME;

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
