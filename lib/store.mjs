// File-only storage (zero DB) for Master CV, background docs, and application dossiers.
import fs from "node:fs";
import path from "node:path";
import { ensureWorkspace, loadConfig } from "./config.mjs";

const normKey = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function sanitizeFolderName(name) {
  const cleaned = String(name || "Entreprise")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Entreprise";
}

export function slugify(s) {
  return String(s || "item")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "item";
}

export function getMasterCv(cfg = loadConfig()) {
  if (!fs.existsSync(cfg.masterCvPath)) return null;
  return JSON.parse(fs.readFileSync(cfg.masterCvPath, "utf8"));
}

export function saveMasterCv(data, cfg = loadConfig()) {
  ensureWorkspace(cfg);
  fs.writeFileSync(cfg.masterCvPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  return cfg.masterCvPath;
}

export function listBackgroundFiles(cfg = loadConfig()) {
  if (!fs.existsSync(cfg.backgroundDir)) return [];
  return fs
    .readdirSync(cfg.backgroundDir, { withFileTypes: true })
    .filter((d) => d.isFile() && !d.name.startsWith("."))
    .map((d) => {
      const fullPath = path.join(cfg.backgroundDir, d.name);
      const stat = fs.statSync(fullPath);
      return {
        name: d.name,
        path: fullPath,
        ext: path.extname(d.name).toLowerCase(),
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      };
    });
}

// Match existing dossier folder case- and space-insensitively to prevent duplicates (e.g. "Cap Gemini" vs "Capgemini").
export function resolveDossierDir(company, cfg = loadConfig(), create = true) {
  ensureWorkspace(cfg);
  const targetNorm = normKey(company);
  const entries = fs.readdirSync(cfg.dossiersDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const existing = entries.find((d) => normKey(d.name) === targetNorm);
  const folderName = existing ? existing.name : sanitizeFolderName(company);
  const folderPath = path.join(cfg.dossiersDir, folderName);
  if (create) fs.mkdirSync(folderPath, { recursive: true });
  return { folderName, folderPath };
}

function listDossierFiles(folderPath) {
  if (!fs.existsSync(folderPath)) return [];
  return fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name !== "application.json")
    .map((d) => d.name)
    .sort();
}

export function listApplications(cfg = loadConfig()) {
  if (!fs.existsSync(cfg.dossiersDir)) return [];
  const folders = fs.readdirSync(cfg.dossiersDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const rows = [];

  for (const dir of folders) {
    const folderPath = path.join(cfg.dossiersDir, dir.name);
    const appFile = path.join(folderPath, "application.json");
    if (!fs.existsSync(appFile)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(appFile, "utf8"));
      rows.push({
        ...raw,
        id: raw.id || slugify(dir.name),
        company: raw.company || dir.name,
        status: raw.status || "draft",
        folderName: dir.name,
        folderPath,
        files: listDossierFiles(folderPath),
      });
    } catch {
      // Skip malformed JSON without crashing the dashboard
    }
  }

  rows.sort((a, b) => {
    const sa = typeof a.ats_score_after === "number" ? a.ats_score_after : -1;
    const sb = typeof b.ats_score_after === "number" ? b.ats_score_after : -1;
    if (sb !== sa) return sb - sa;
    return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
  });

  return rows;
}

export function saveApplication(payload, cfg = loadConfig()) {
  if (!payload || !payload.company) {
    throw new Error("Application payload must include a 'company' field.");
  }
  const { folderName, folderPath } = resolveDossierDir(payload.company, cfg, true);
  const appFile = path.join(folderPath, "application.json");
  const now = new Date().toISOString();

  let existing = {};
  if (fs.existsSync(appFile)) {
    try {
      existing = JSON.parse(fs.readFileSync(appFile, "utf8"));
    } catch {
      existing = {};
    }
  }

  const merged = {
    ...existing,
    ...payload,
    id: existing.id || payload.id || slugify(folderName),
    company: payload.company || existing.company || folderName,
    status: payload.status || existing.status || "draft",
    created_at: existing.created_at || now,
    updated_at: now,
  };
  delete merged.folderName;
  delete merged.folderPath;
  delete merged.files;

  fs.writeFileSync(appFile, JSON.stringify(merged, null, 2) + "\n", "utf8");
  return {
    ...merged,
    folderName,
    folderPath,
    files: listDossierFiles(folderPath),
  };
}

export function patchApplication(idOrCompany, patch, cfg = loadConfig()) {
  const apps = listApplications(cfg);
  const target = apps.find(
    (a) => a.id === idOrCompany || normKey(a.company) === normKey(idOrCompany) || a.folderName === idOrCompany
  );
  if (!target) {
    throw new Error(`Candidature introuvable : ${idOrCompany}`);
  }
  return saveApplication({ ...target, ...patch, company: target.company, id: target.id }, cfg);
}

export function depositFiles(company, sourceFiles, cfg = loadConfig()) {
  const { folderName, folderPath } = resolveDossierDir(company, cfg, true);
  const copied = [];
  for (const src of sourceFiles) {
    if (!src || !fs.existsSync(src)) continue;
    const dest = path.join(folderPath, path.basename(src));
    if (path.resolve(src) !== path.resolve(dest)) {
      fs.copyFileSync(src, dest);
    }
    copied.push(dest);
  }
  return { folderName, folderPath, copied };
}
