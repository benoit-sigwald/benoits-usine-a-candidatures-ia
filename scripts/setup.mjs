// Assistant d'installation interactif : crée le répertoire CV local, les raccourcis du tableau de bord,
// le fichier .env et vérifie les dépendances optionnelles (LibreOffice + PyMuPDF).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { REPO_ROOT, ensureWorkspace, loadConfig } from "../lib/config.mjs";
import { findPythonWithPyMuPdf, findSoffice } from "../lib/render.mjs";

function parseArgs(argv) {
  const opts = { yes: false, dir: "", port: "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--yes" || argv[i] === "-y") opts.yes = true;
    else if (argv[i] === "--dir" && argv[i + 1]) { opts.dir = argv[++i]; }
    else if (argv[i] === "--port" && argv[i + 1]) { opts.port = argv[++i]; }
  }
  return opts;
}

function createLaunchers(cvRoot, repoRoot, port) {
  const batPath = path.join(cvRoot, "Open-CV-Tracker.bat");
  const batContent = [
    "@echo off",
    "title Benoit's Usine à Candidatures IA - Tableau de bord local",
    `cd /d "${repoRoot}"`,
    `set "CV_ROOT=${cvRoot}"`,
    `set "DASHBOARD_PORT=${port}"`,
    `start "" "http://127.0.0.1:${port}"`,
    "node dashboard/server.mjs",
    "pause",
    "",
  ].join("\r\n");
  fs.writeFileSync(batPath, batContent, "utf8");

  const shPath = path.join(cvRoot, "Open-CV-Tracker.command");
  const shContent = [
    "#!/usr/bin/env bash",
    `cd "${repoRoot}"`,
    `export CV_ROOT="${cvRoot}"`,
    `export DASHBOARD_PORT="${port}"`,
    `(sleep 1 && (open "http://127.0.0.1:${port}" 2>/dev/null || xdg-open "http://127.0.0.1:${port}" 2>/dev/null)) &`,
    "node dashboard/server.mjs",
    "",
  ].join("\n");
  fs.writeFileSync(shPath, shContent, { encoding: "utf8", mode: 0o755 });
  return { batPath, shPath };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const current = loadConfig();
  const defaultDir = opts.dir || current.cvRoot || path.join(os.homedir(), "CV-Analyser");
  let chosenDir = defaultDir;
  let chosenPort = Number(opts.port) || current.dashboardPort || 3456;

  console.log("\n=== Installation de Benoit's Usine à Candidatures IA ===\n");

  if (!opts.yes && input.isTTY) {
    const rl = readline.createInterface({ input, output });
    try {
      const ansDir = await rl.question(`Répertoire local de vos CV et candidatures [${defaultDir}] : `);
      if (ansDir.trim()) chosenDir = ansDir.trim();
      const ansPort = await rl.question(`Port du tableau de bord local [${chosenPort}] : `);
      if (ansPort.trim() && Number(ansPort.trim())) chosenPort = Number(ansPort.trim());
    } finally {
      rl.close();
    }
  }

  const resolvedDir = chosenDir.startsWith("~")
    ? path.join(os.homedir(), chosenDir.slice(1))
    : path.resolve(chosenDir);

  // Écrit .env dans le dépôt cloné
  const envPath = path.join(REPO_ROOT, ".env");
  const envLines = [
    `CV_ROOT=${resolvedDir.replace(/\\/g, "/")}`,
    `DASHBOARD_PORT=${chosenPort}`,
    "",
  ];
  fs.writeFileSync(envPath, envLines.join("\n"), "utf8");

  // Crée l'arborescence locale
  const cfg = ensureWorkspace({
    ...current,
    cvRoot: resolvedDir,
    dossiersDir: path.join(resolvedDir, "dossiers"),
    backgroundDir: path.join(resolvedDir, "my-background"),
    assetsDir: path.join(resolvedDir, "assets"),
    masterCvPath: path.join(resolvedDir, "master-cv.json"),
    dashboardPort: chosenPort,
  });

  // Copie le Master CV d'exemple uniquement s'il n'existe pas déjà
  const sampleSrc = path.join(REPO_ROOT, "templates", "sample-master-cv.json");
  let seededMaster = false;
  if (!fs.existsSync(cfg.masterCvPath) && fs.existsSync(sampleSrc)) {
    fs.copyFileSync(sampleSrc, cfg.masterCvPath);
    seededMaster = true;
  }

  // Crée un README dans my-background/ pour guider l'utilisateur
  const bgReadme = path.join(cfg.backgroundDir, "LISEZ-MOI.txt");
  if (!fs.existsSync(bgReadme)) {
    fs.writeFileSync(
      bgReadme,
      [
        "Déposez ici tous vos documents de parcours pour entraîner votre assistant IA :",
        "- Votre ou vos CV actuels (.docx, .pdf, .txt, .md)",
        "- Votre export PDF LinkedIn",
        "- Vos bilans annuels, notes de projets, réalisations chiffrées, lettres passées",
        "",
        "Puis ouvrez le dépôt dans votre assistant IA (Claude Code, Antigravity, Cursor, Codex...)",
        "et lancez la commande : /import-cv",
        "",
      ].join("\n"),
      "utf8"
    );
  }

  // Crée les raccourcis du tableau de bord local dans <CV_ROOT>
  const { batPath, shPath } = createLaunchers(resolvedDir, REPO_ROOT, chosenPort);

  // Vérification des outils optionnels
  const soffice = findSoffice();
  const py = await findPythonWithPyMuPdf();

  console.log(`\n✓ Répertoire CV créé : ${resolvedDir}`);
  console.log(`  ├── master-cv.json      ${seededMaster ? "(initialisé avec un profil exemple)" : "(existant conservé)"}`);
  console.log(`  ├── my-background/      (déposez ici vos anciens CV et notes)`);
  console.log(`  ├── assets/             (déposez ici votre photo optionnelle : photo.jpg)`);
  console.log(`  ├── dossiers/           (vos candidatures générées)`);
  console.log(`  └── ${process.platform === "win32" ? path.basename(batPath) : path.basename(shPath)} (raccourci tableau de bord)`);
  console.log(`\n✓ Configuration écrite dans : ${envPath}`);
  console.log("\n--- État des outils optionnels (validation PDF 1 page) ---");
  console.log(`  LibreOffice : ${soffice ? `OK (${soffice})` : "Absent (optionnel — DOCX fonctionne sans)"}`);
  console.log(`  PyMuPDF     : ${py ? `OK (${py})` : "Absent (optionnel — voir INSTALL.md)"}`);
  console.log("\nProchaines étapes :");
  console.log(`  1. Déposez vos CV/documents dans : ${cfg.backgroundDir}`);
  console.log("  2. Ouvrez ce dépôt dans votre assistant IA et lancez : /import-cv");
  console.log(`  3. Lancez le tableau de bord : npm run dashboard  (ou double-cliquez sur ${path.basename(batPath)})\n`);
}

main().catch((err) => {
  console.error("Erreur lors du setup :", err.message);
  process.exit(1);
});
