// Test de bout en bout (smoke test) dans un répertoire temporaire isolé.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { REPO_ROOT, loadConfig } from "../lib/config.mjs";
import { createDashboardServer } from "../dashboard/server.mjs";

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cv-analyser-test-"));
const env = { ...process.env, CV_ROOT: tmpRoot, DASHBOARD_PORT: "0" };

function runCli(args) {
  const out = execFileSync(process.execPath, [path.join(REPO_ROOT, "scripts", "cv-cli.mjs"), ...args], {
    env,
    encoding: "utf8",
  });
  return JSON.parse(out);
}

try {
  // 1. Setup non-interactif
  execFileSync(process.execPath, [path.join(REPO_ROOT, "scripts", "setup.mjs"), "--yes", "--dir", tmpRoot], {
    env,
    stdio: "pipe",
  });
  assert.ok(fs.existsSync(path.join(tmpRoot, "master-cv.json")), "master-cv.json créé");
  assert.ok(fs.existsSync(path.join(tmpRoot, "my-background", "LISEZ-MOI.txt")), "my-background créé");
  assert.ok(fs.existsSync(path.join(tmpRoot, "Open-CV-Tracker.bat")), "lanceur Windows créé");
  assert.ok(fs.existsSync(path.join(tmpRoot, "Open-CV-Tracker.command")), "lanceur macOS/Linux créé");

  // 2. Health & master-get
  const health = runCli(["health"]);
  assert.equal(health.ok, true);
  assert.equal(health.masterCvExists, true);

  const master = runCli(["master-get"]);
  assert.equal(master.data.identity.name, "Alex MARTIN");

  // 3. Build CV DOCX (+ PDF si LibreOffice est installé)
  const cvRes = runCli([
    "build-cv",
    "--company", "Acme Cloud",
    "--data", path.join(tmpRoot, "master-cv.json"),
  ]);
  assert.equal(cvRes.ok, true);
  assert.ok(fs.existsSync(cvRes.docxPath), "CV DOCX généré");
  assert.ok(cvRes.charCount > 500, "Texte DOCX lisible sans dépendance externe");

  // 4. Build Letter DOCX
  const letterTxt = path.join(tmpRoot, "tmp-letter.txt");
  fs.writeFileSync(
    letterTxt,
    "Objet : VP Engineering - Acme Cloud\n\nVotre migration Kubernetes multi-région exige une gouvernance FinOps immédiate.\n\n- Réduction de 32 % des coûts AWS chez NovaScale.\n- SLA porté à 99,96 % sur 120 M requêtes/jour.\n\nAlex MARTIN\n",
    "utf8"
  );
  const letterRes = runCli(["build-letter", "--company", "Acme Cloud", "--body", letterTxt]);
  assert.equal(letterRes.ok, true);
  assert.ok(fs.existsSync(letterRes.docxPath), "Lettre DOCX générée");
  assert.equal(letterRes.emDashCount, 0, "0 tiret cadratin dans la lettre");

  // 5. ATS score (token-stream exact : 'RAG' ne doit pas matcher 'Leverage')
  const specFile = path.join(tmpRoot, "tmp-spec.txt");
  fs.writeFileSync(specFile, "We need Kubernetes, AWS, FinOps, RAG, Terraform, and Leverage experience.", "utf8");
  const atsRes = runCli(["ats-score", "--spec", specFile, "--cv", cvRes.docxPath, "--keywords", "Kubernetes,AWS,FinOps,RAG,COBOL"]);
  assert.equal(atsRes.ok, true);
  assert.ok(atsRes.covered.includes("Kubernetes"));
  assert.ok(atsRes.missing.includes("COBOL"));

  // 6. Save application + anti-doublon de dossier ("acme cloud" -> "Acme Cloud")
  const appFile = path.join(tmpRoot, "tmp-app.json");
  fs.writeFileSync(
    appFile,
    JSON.stringify({
      company: "acme cloud",
      role: "VP Engineering",
      location: "Lyon / Hybride",
      lang: "fr",
      ats_score_before: 72,
      ats_score_after: atsRes.percent,
      status: "sent",
      salary_benchmark: {
        range_year_eur: "110 - 130 k",
        factors: "Scope 45 ingénieurs, Lyon/hybride, variable 15 %",
        sources: "Étude Robert Walters 2026, Glassdoor France, Levels.fyi",
      },
      cv_notes: "Candidature envoyée",
    }),
    "utf8"
  );
  const saveRes = runCli(["app-save", "--file", appFile]);
  assert.equal(saveRes.ok, true);
  assert.equal(saveRes.application.folderName, "Acme Cloud", "Pas de dossier doublon");

  // 7. Dashboard HTTP API (GET, PATCH, PUT, path traversal guard)
  process.env.CV_ROOT = tmpRoot;
  const server = createDashboardServer(loadConfig());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const rList = await fetch(`${base}/api/applications`).then((r) => r.json());
    assert.equal(rList.ok, true);
    assert.equal(rList.count, 1);
    assert.equal(rList.candidateName, "Alex MARTIN");
    assert.ok(rList.rows[0].salary_benchmark.sources.includes("Robert Walters"), "Sources salariales conservées");

    const id = rList.rows[0].id;
    const rPatch = await fetch(`${base}/api/applications/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "interview", next_action: "15/12 14h00 - Entretien CTO", cv_notes: "Très bon retour" }),
    }).then((r) => r.json());
    assert.equal(rPatch.ok, true);
    assert.equal(rPatch.application.status, "interview");

    // Path traversal guard on /api/open
    const rBlock = await fetch(`${base}/api/open`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder: "../../Windows" }),
    });
    assert.equal(rBlock.status, 403, "Path traversal bloqué");
  } finally {
    server.close();
  }

  console.log("SMOKE TEST PASSED (setup, CLI, DOCX, ATS, anti-doublon, dashboard API & security).");
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
  // Supprime le .env créé par setup dans le repo si besoin
  const envPath = path.join(REPO_ROOT, ".env");
  if (fs.existsSync(envPath)) fs.unlinkSync(envPath);
}
