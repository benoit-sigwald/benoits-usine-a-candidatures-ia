// CLI locale zéro-MCP pour Benoit's Usine à Candidatures IA.
// Utilisable directement par tout assistant IA (Claude Code, Antigravity, Cursor, Codex) ou en terminal.
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { REPO_ROOT, ensureWorkspace, loadConfig } from "../lib/config.mjs";
import {
  depositFiles,
  getMasterCv,
  listApplications,
  listBackgroundFiles,
  resolveDossierDir,
  saveApplication,
  saveMasterCv,
} from "../lib/store.mjs";
import { cvDataToText, extractKeywords, scoreText } from "../lib/ats.mjs";
import {
  docxCharCount,
  docxEmDashCount,
  docxText,
  findPythonWithPyMuPdf,
  findSoffice,
  tryConvertAndInspectPdf,
} from "../lib/render.mjs";

const run = promisify(execFile);

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    }
  }
  return flags;
}

function outJson(obj) {
  console.log(JSON.stringify(obj, null, 2));
}

async function cmdHealth(cfg) {
  const soffice = findSoffice(cfg.sofficePath);
  const python = await findPythonWithPyMuPdf(cfg.pythonBin);
  const apps = listApplications(cfg);
  const bg = listBackgroundFiles(cfg);
  outJson({
    ok: true,
    cvRoot: cfg.cvRoot,
    cvRootExists: fs.existsSync(cfg.cvRoot),
    masterCvExists: fs.existsSync(cfg.masterCvPath),
    photoPath: cfg.photoPath,
    backgroundFilesCount: bg.length,
    applicationsCount: apps.length,
    dashboardPort: cfg.dashboardPort,
    optionalTools: {
      libreOffice: Boolean(soffice),
      sofficePath: soffice,
      pyMuPdf: Boolean(python),
      pythonBin: python,
    },
  });
}

async function cmdBuildCv(cfg, flags) {
  if (!flags.data || !flags.company) {
    throw new Error("Usage: cv-cli.mjs build-cv --company <Nom> --data <cv.json> [--out <fichier.docx>] [--photo <img|none>]");
  }
  ensureWorkspace(cfg);
  const { folderPath } = resolveDossierDir(flags.company, cfg, true);
  const cvData = JSON.parse(fs.readFileSync(flags.data, "utf8"));
  const candidateSlug = String(cvData.identity?.name || "CV").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  const companySlug = String(flags.company).replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  const outDocx = flags.out ? path.resolve(flags.out) : path.join(folderPath, `CV_${candidateSlug}_${companySlug}.docx`);

  const photo = flags.photo === "none" ? null : flags.photo || cfg.photoPath;
  const genArgs = [path.join(REPO_ROOT, "scripts", "generate-cv.mjs"), "--data", path.resolve(flags.data), "--out", outDocx];
  if (photo && fs.existsSync(photo)) genArgs.push("--photo", path.resolve(photo));

  await run(process.execPath, genArgs, { timeout: 60000 });
  const emDashCount = docxEmDashCount(outDocx);
  const charCount = docxCharCount(outDocx);
  const pdf = await tryConvertAndInspectPdf(outDocx, { sofficePath: cfg.sofficePath, pythonBin: cfg.pythonBin });

  outJson({
    ok: true,
    docxPath: outDocx,
    charCount,
    emDashCount,
    ...pdf,
  });
}

async function cmdBuildLetter(cfg, flags) {
  if (!flags.body || !flags.company) {
    throw new Error("Usage: cv-cli.mjs build-letter --company <Nom> --body <letter.txt> [--name <Nom>] [--contact <ligne>] [--out <fichier.docx>]");
  }
  ensureWorkspace(cfg);
  const { folderPath } = resolveDossierDir(flags.company, cfg, true);
  const master = getMasterCv(cfg) || {};
  const id = master.identity || {};
  const name = flags.name || id.name || "Prénom NOM";
  const contact = flags.contact || [id.location, id.phone, id.email, id.github].filter(Boolean).join(" · ");
  const color = flags.color || master.theme?.primaryColor || "1F4E79";
  const font = flags.font || master.theme?.font || "Calibri";

  const candidateSlug = String(name).replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  const companySlug = String(flags.company).replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  const outDocx = flags.out ? path.resolve(flags.out) : path.join(folderPath, `Lettre_${candidateSlug}_${companySlug}.docx`);

  const genArgs = [
    path.join(REPO_ROOT, "scripts", "generate-letter.mjs"),
    "--body", path.resolve(flags.body),
    "--name", name,
    "--contact", contact,
    "--color", color,
    "--font", font,
    "--out", outDocx,
  ];
  await run(process.execPath, genArgs, { timeout: 60000 });
  const emDashCount = docxEmDashCount(outDocx);
  const pdf = await tryConvertAndInspectPdf(outDocx, { sofficePath: cfg.sofficePath, pythonBin: cfg.pythonBin });

  outJson({
    ok: true,
    docxPath: outDocx,
    emDashCount,
    ...pdf,
  });
}

async function cmdAtsScore(cfg, flags) {
  if (!flags.spec || (!flags.cv && !flags.master)) {
    throw new Error("Usage: cv-cli.mjs ats-score --spec <offre.txt> (--cv <cv.docx|cv.json> | --master) [--keywords <k1,k2,...>]");
  }
  const jobSpec = fs.existsSync(flags.spec) ? fs.readFileSync(flags.spec, "utf8") : String(flags.spec);
  let cvText = "";
  if (flags.master) {
    const master = getMasterCv(cfg);
    if (!master) throw new Error(`Master CV introuvable : ${cfg.masterCvPath}`);
    cvText = cvDataToText(master);
  } else if (flags.cv.toLowerCase().endsWith(".docx")) {
    cvText = docxText(path.resolve(flags.cv));
  } else if (flags.cv.toLowerCase().endsWith(".json")) {
    cvText = cvDataToText(JSON.parse(fs.readFileSync(path.resolve(flags.cv), "utf8")));
  } else {
    cvText = fs.readFileSync(path.resolve(flags.cv), "utf8");
  }

  const keywords = flags.keywords
    ? String(flags.keywords).split(",").map((s) => s.trim()).filter(Boolean)
    : extractKeywords(jobSpec);

  const result = scoreText(cvText, keywords);
  outJson({ ok: true, ...result });
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const flags = parseFlags(rest);
  const cfg = loadConfig();

  switch (cmd) {
    case "health":
      return cmdHealth(cfg);
    case "master-get":
      return outJson({ ok: true, path: cfg.masterCvPath, data: getMasterCv(cfg) });
    case "master-set": {
      if (!flags.file) throw new Error("Usage: cv-cli.mjs master-set --file <master-cv.json>");
      const data = JSON.parse(fs.readFileSync(path.resolve(flags.file), "utf8"));
      const savedPath = saveMasterCv(data, cfg);
      return outJson({ ok: true, savedPath });
    }
    case "list-background":
      return outJson({ ok: true, dir: cfg.backgroundDir, files: listBackgroundFiles(cfg) });
    case "build-cv":
      return cmdBuildCv(cfg, flags);
    case "build-letter":
      return cmdBuildLetter(cfg, flags);
    case "ats-score":
      return cmdAtsScore(cfg, flags);
    case "app-list":
      return outJson({ ok: true, count: listApplications(cfg).length, rows: listApplications(cfg) });
    case "app-save": {
      if (!flags.file) throw new Error("Usage: cv-cli.mjs app-save --file <application.json>");
      const payload = JSON.parse(fs.readFileSync(path.resolve(flags.file), "utf8"));
      const saved = saveApplication(payload, cfg);
      return outJson({ ok: true, application: saved });
    }
    case "deposit": {
      if (!flags.company || !flags.files) {
        throw new Error("Usage: cv-cli.mjs deposit --company <Nom> --files <f1,f2,...>");
      }
      const files = String(flags.files).split(",").map((f) => path.resolve(f.trim()));
      const res = depositFiles(flags.company, files, cfg);
      return outJson({ ok: true, ...res });
    }
    default:
      console.error(
        "Commandes disponibles :\n" +
          "  health | master-get | master-set | list-background |\n" +
          "  build-cv | build-letter | ats-score | app-list | app-save | deposit"
      );
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  process.exit(1);
});
