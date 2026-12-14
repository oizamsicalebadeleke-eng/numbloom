import { create } from "zustand";

/**
 * Self-update. In the desktop app it asks GitHub releases (via Tauri's updater, which checks the
 * release's signature) whether a newer version exists. Nothing downloads until the learner says so,
 * and nothing restarts mid-lesson: the banner only lives on the path screen.
 */

export interface AvailableUpdate {
  version: string;
  notes?: string;
  /** Download, verify and install, reporting progress 0..1 when the size is known. */
  install: (onProgress: (fraction: number | null) => void) => Promise<void>;
}

export interface Updater {
  /** null when already up to date. */
  check: () => Promise<AvailableUpdate | null>;
  relaunch: () => Promise<void>;
}

export type UpdateStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "current" }
  | { kind: "available"; version: string; notes?: string }
  | { kind: "installing"; version: string; progress: number | null }
  | { kind: "error"; message: string };

interface UpdateStore {
  status: UpdateStatus;
  /** Hidden until the next check: the learner said "later". */
  dismissed: boolean;
  check: () => Promise<void>;
  install: () => Promise<void>;
  dismiss: () => void;
}

export function createUpdateStore(updater: Updater | null) {
  let pending: AvailableUpdate | null = null;
  return create<UpdateStore>((set, get) => ({
    status: { kind: "idle" },
    dismissed: false,

    check: async () => {
      if (!updater) return;
      const busy = get().status.kind;
      if (busy === "checking" || busy === "installing") return;
      set({ status: { kind: "checking" }, dismissed: false });
      try {
        pending = await updater.check();
        set({ status: pending ? { kind: "available", version: pending.version, notes: pending.notes } : { kind: "current" } });
      } catch (e) {
        // Offline, GitHub down, no release yet: never a big deal, just say so in settings.
        set({ status: { kind: "error", message: String(e) } });
      }
    },

    install: async () => {
      if (!updater || !pending) return;
      const version = pending.version;
      set({ status: { kind: "installing", version, progress: null } });
      try {
        await pending.install((progress) => set({ status: { kind: "installing", version, progress } }));
        await updater.relaunch();
      } catch (e) {
        set({ status: { kind: "error", message: String(e) } });
      }
    },

    dismiss: () => set({ dismissed: true }),
  }));
}

/** The real updater, only inside the desktop app. Loaded lazily so the browser build never needs it. */
async function tauriUpdater(): Promise<Updater | null> {
  const { isTauri } = await import("@tauri-apps/api/core");
  if (!isTauri()) return null;
  const [{ check }, { relaunch }] = await Promise.all([import("@tauri-apps/plugin-updater"), import("@tauri-apps/plugin-process")]);
  return {
    check: async () => {
      const update = await check();
      if (!update) return null;
      return {
        version: update.version,
        notes: update.body,
        install: async (onProgress) => {
          let total = 0;
          let done = 0;
          await update.downloadAndInstall((event) => {
            if (event.event === "Started") total = event.data.contentLength ?? 0;
            if (event.event === "Progress") {
              done += event.data.chunkLength;
              onProgress(total ? done / total : null);
            }
            if (event.event === "Finished") onProgress(1);
          });
        },
      };
    },
    relaunch,
  };
}

/** Real updater in the app; in a browser, tests can swap one in through window.__numbloom. */
let updaterImpl: Updater | null = null;
export const useUpdates = createUpdateStore({
  check: () => (updaterImpl ? updaterImpl.check() : Promise.resolve(null)),
  relaunch: () => (updaterImpl ? updaterImpl.relaunch() : Promise.resolve()),
});

export function setUpdater(u: Updater | null) {
  updaterImpl = u;
}

/** Wire up the desktop updater and check once, shortly after start (not in dev builds). */
export async function startUpdateChecks() {
  const real = await tauriUpdater().catch(() => null);
  if (!real) return;
  setUpdater(real);
  if (!import.meta.env.DEV) setTimeout(() => void useUpdates.getState().check(), 5000);
}
