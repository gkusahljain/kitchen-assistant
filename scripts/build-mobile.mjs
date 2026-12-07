import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const apiDir = path.join(rootDir, "src", "app", "api");
const backupDir = path.join(rootDir, ".api-mobile-backup");
const nextCacheDir = path.join(rootDir, ".next");

function moveDir(src, dest) {
  if (!fs.existsSync(src)) return false;
  fs.rmSync(dest, { recursive: true, force: true });
  fs.renameSync(src, dest);
  return true;
}

let movedApi = false;

try {
  // Next.js static export (`output: 'export'`) cannot bundle Route Handlers,
  // so temporarily stash `src/app/api` while generating `out/` for Capacitor.
  movedApi = moveDir(apiDir, backupDir);
  if (fs.existsSync(nextCacheDir)) {
    fs.rmSync(nextCacheDir, { recursive: true, force: true });
  }

  console.log("[build:mobile] Building static bundle (out/) for Capacitor...");
  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      MOBILE_BUILD: "true",
    },
  });
  console.log("[build:mobile] Static bundle generated at ./out");
} finally {
  if (movedApi) {
    moveDir(backupDir, apiDir);
    console.log("[build:mobile] Restored src/app/api");
  }
}
