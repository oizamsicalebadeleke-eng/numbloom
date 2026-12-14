import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useApp } from "./stores/app";
import { soundLog } from "./sound";
import { useSession } from "./stores/session";
import { setUpdater, startUpdateChecks, useUpdates } from "./updates";
import "./styles/index.css";

// Dev-only hooks so Playwright can read the current answer and open any lesson. Stripped from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __numbloom: unknown }).__numbloom = {
    session: useSession,
    sounds: soundLog,
    // Fake update server for tests: a check that offers `version`, and records installs.
    fakeUpdate: (version: string | null) => {
      const log: string[] = [];
      (window as unknown as { __updateLog: string[] }).__updateLog = log;
      setUpdater({
        check: async () => (version ? { version, install: async (p) => { p(0.5); p(1); log.push("installed"); } } : null),
        relaunch: async () => void log.push("relaunched"),
      });
      void useUpdates.getState().check();
    },
    updateLog: () => (window as unknown as { __updateLog?: string[] }).__updateLog,
    openLesson: (lessonId: string) => useApp.getState().go({ name: "lesson", lessonId }),
  };
}

void startUpdateChecks();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
