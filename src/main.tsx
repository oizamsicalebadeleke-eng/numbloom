import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useSession } from "./stores/session";
import "./styles/index.css";

// Dev-only hook so Playwright can read the current answer. Stripped from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __numbloom: unknown }).__numbloom = { session: useSession };
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
