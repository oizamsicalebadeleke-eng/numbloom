import { describe, expect, it, vi } from "vitest";
import { createUpdateStore, type AvailableUpdate } from "./updates";

const update = (over: Partial<AvailableUpdate> = {}): AvailableUpdate => ({
  version: "0.2.0",
  install: async (onProgress) => {
    onProgress(0.5);
    onProgress(1);
  },
  ...over,
});

describe("update store", () => {
  it("does nothing without an updater (browser build)", async () => {
    const store = createUpdateStore(null);
    await store.getState().check();
    expect(store.getState().status).toEqual({ kind: "idle" });
  });

  it("reports up to date", async () => {
    const store = createUpdateStore({ check: async () => null, relaunch: async () => {} });
    await store.getState().check();
    expect(store.getState().status).toEqual({ kind: "current" });
  });

  it("offers an update and installs it only when asked, then restarts", async () => {
    const install = vi.fn(update().install);
    const relaunch = vi.fn(async () => {});
    const store = createUpdateStore({ check: async () => update({ install, notes: "New stuff" }), relaunch });
    await store.getState().check();
    expect(store.getState().status).toEqual({ kind: "available", version: "0.2.0", notes: "New stuff" });
    expect(install).not.toHaveBeenCalled();

    const progress: (number | null)[] = [];
    store.subscribe((s) => s.status.kind === "installing" && progress.push(s.status.progress));
    await store.getState().install();
    expect(install).toHaveBeenCalledOnce();
    expect(progress).toEqual([null, 0.5, 1]);
    expect(relaunch).toHaveBeenCalledOnce();
  });

  it("turns failures into a quiet error, without restarting", async () => {
    const offline = createUpdateStore({ check: async () => Promise.reject(new Error("offline")), relaunch: async () => {} });
    await offline.getState().check();
    expect(offline.getState().status).toMatchObject({ kind: "error", message: "Error: offline" });

    const relaunch = vi.fn(async () => {});
    const bad = createUpdateStore({
      check: async () => update({ install: async () => Promise.reject(new Error("bad signature")) }),
      relaunch,
    });
    await bad.getState().check();
    await bad.getState().install();
    expect(bad.getState().status).toMatchObject({ kind: "error", message: "Error: bad signature" });
    expect(relaunch).not.toHaveBeenCalled();
  });

  it("can be dismissed until the next check", async () => {
    const store = createUpdateStore({ check: async () => update(), relaunch: async () => {} });
    await store.getState().check();
    store.getState().dismiss();
    expect(store.getState().dismissed).toBe(true);
    await store.getState().check();
    expect(store.getState().dismissed).toBe(false);
  });
});
