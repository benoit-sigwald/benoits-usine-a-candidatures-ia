// Resolves repository paths and user local CV_ROOT without external dependencies.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "..");

function parseEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key) out[key] = val;
  }
  return out;
}

export function loadConfig() {
  const dotEnv = parseEnvFile(path.join(REPO_ROOT, ".env"));
  const get = (k, fallback = "") => process.env[k] || dotEnv[k] || fallback;

  const rawRoot = get("CV_ROOT", path.join(os.homedir(), "CV-Analyser"));
  const cvRoot = rawRoot.startsWith("~")
    ? path.join(os.homedir(), rawRoot.slice(1))
    : path.resolve(rawRoot);

  const port = Number(get("DASHBOARD_PORT", "3456")) || 3456;

  return {
    repoRoot: REPO_ROOT,
    cvRoot,
    dossiersDir: path.join(cvRoot, "dossiers"),
    backgroundDir: path.join(cvRoot, "my-background"),
    assetsDir: path.join(cvRoot, "assets"),
    masterCvPath: path.join(cvRoot, "master-cv.json"),
    photoPath: findPhoto(path.join(cvRoot, "assets")),
    dashboardPort: port,
    sofficePath: get("SOFFICE_PATH", ""),
    pythonBin: get("PYTHON_BIN", ""),
  };
}

function findPhoto(assetsDir) {
  for (const name of ["photo.jpg", "photo.jpeg", "photo.png"]) {
    const p = path.join(assetsDir, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function ensureWorkspace(cfg = loadConfig()) {
  fs.mkdirSync(cfg.cvRoot, { recursive: true });
  fs.mkdirSync(cfg.dossiersDir, { recursive: true });
  fs.mkdirSync(cfg.backgroundDir, { recursive: true });
  fs.mkdirSync(cfg.assetsDir, { recursive: true });
  return cfg;
}
