import { isTauri } from "@tauri-apps/api/core";
import { LocalRepo } from "./localRepo";
import type { Repo } from "./repo";
import { SqliteRepo } from "./sqliteRepo";

/** SQLite inside the desktop app; localStorage when running in a plain browser (dev, e2e). */
export const repo: Repo = isTauri() ? new SqliteRepo() : new LocalRepo();
export type { Profile } from "./repo";
