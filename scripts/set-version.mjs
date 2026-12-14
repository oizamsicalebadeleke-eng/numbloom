#!/usr/bin/env node
// Usage: npm run version:set -- 0.2.0        → writes the version everywhere it lives
//        node scripts/set-version.mjs --check v0.2.0  → fails unless every file says 0.2.0 (used by the release workflow)
import { readFileSync, writeFileSync } from "node:fs";

const FILES = {
  pkg: "package.json",
  lock: "package-lock.json",
  tauri: "src-tauri/tauri.conf.json",
  cargo: "src-tauri/Cargo.toml",
};
const SEMVER = /^\d+\.\d+\.\d+$/;

const read = (f) => readFileSync(f, "utf8");
const json = (f) => JSON.parse(read(f));
const cargoVersion = () => read(FILES.cargo).match(/^\[package\][\s\S]*?^version = "([^"]+)"/m)[1];

function current() {
  return {
    [FILES.pkg]: json(FILES.pkg).version,
    [FILES.lock]: json(FILES.lock).version,
    [FILES.tauri]: json(FILES.tauri).version,
    [FILES.cargo]: cargoVersion(),
  };
}

const [flag, arg] = process.argv.slice(2);

if (flag === "--check") {
  const want = (arg ?? "").replace(/^v/, "");
  const found = current();
  const wrong = Object.entries(found).filter(([, v]) => v !== want);
  if (!SEMVER.test(want) || wrong.length) {
    console.error(`Tag ${arg} doesn't match the app version:`);
    for (const [f, v] of Object.entries(found)) console.error(`  ${f}: ${v}`);
    console.error(`Run "npm run version:set -- ${want}", commit, and tag again.`);
    process.exit(1);
  }
  console.log(`Version ${want} matches the tag.`);
  process.exit(0);
}

const version = flag;
if (!SEMVER.test(version ?? "")) {
  console.error("Usage: npm run version:set -- 1.2.3");
  process.exit(1);
}
const writeJson = (f, update) => {
  const data = json(f);
  update(data);
  writeFileSync(f, JSON.stringify(data, null, 2) + "\n");
};
writeJson(FILES.pkg, (d) => (d.version = version));
writeJson(FILES.lock, (d) => {
  d.version = version;
  if (d.packages?.[""]) d.packages[""].version = version;
});
writeJson(FILES.tauri, (d) => (d.version = version));
writeFileSync(FILES.cargo, read(FILES.cargo).replace(/^(\[package\][\s\S]*?^version = ")[^"]+"/m, `$1${version}"`));
console.log(`Numbloom is now version ${version}. Next: commit, then  git tag v${version} && git push origin v${version}`);
