import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useApp } from "./stores/app";
import { soundLog } from "./sound";
import { useSession } from "./stores/session";
import "./styles/index.css";

// Dev-only hooks so Playwright can read the current answer and open any lesson. Stripped from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __numbloom: unknown }).__numbloom = {
    session: useSession,
    sounds: soundLog,
    openLesson: (lessonId: string) => useApp.getState().go({ name: "lesson", lessonId }),
  };
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
