// Serveur local zéro-dépendance pour le tableau de bord de suivi des candidatures.
// Lit et écrit directement dans <CV_ROOT>/dossiers/*/application.json et <CV_ROOT>/master-cv.json.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ensureWorkspace, loadConfig } from "../lib/config.mjs";
import { getMasterCv, listApplications, listBackgroundFiles, patchApplication, saveMasterCv } from "../lib/store.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) {
        reject(new Error("Payload trop volumineux"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("JSON invalide"));
      }
    });
    req.on("error", reject);
  });
}

function openLocalPath(targetPath) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", targetPath], { detached: true, stdio: "ignore" }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [targetPath], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [targetPath], { detached: true, stdio: "ignore" }).unref();
  }
}

function isInsideDir(baseDir, candidatePath) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(candidatePath));
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export function createDashboardServer(cfg = loadConfig()) {
  ensureWorkspace(cfg);

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
    const pathname = reqUrl.pathname || "/";
    const method = req.method || "GET";

    try {
      // GET /api/applications
      if (method === "GET" && pathname === "/api/applications") {
        const rows = listApplications(cfg);
        const master = getMasterCv(cfg);
        return sendJson(res, 200, {
          ok: true,
          count: rows.length,
          updated: new Date().toISOString(),
          cvRoot: cfg.cvRoot,
          candidateName: master?.identity?.name || "",
          candidateTitle: master?.identity?.title || "",
          backgroundCount: listBackgroundFiles(cfg).length,
          rows,
        });
      }

      // PATCH /api/applications/:id
      if (method === "PATCH" && pathname.startsWith("/api/applications/")) {
        const id = decodeURIComponent(pathname.slice("/api/applications/".length));
        const body = await readJsonBody(req);
        const allowed = {};
        for (const k of ["status", "cv_notes", "salary_benchmark", "next_action", "next_interview", "location", "positioning"]) {
          if (body[k] !== undefined) allowed[k] = body[k];
        }
        const updated = patchApplication(id, allowed, cfg);
        return sendJson(res, 200, { ok: true, application: updated });
      }

      // GET /api/master-cv
      if (method === "GET" && pathname === "/api/master-cv") {
        return sendJson(res, 200, {
          ok: true,
          path: cfg.masterCvPath,
          data: getMasterCv(cfg),
        });
      }

      // PUT /api/master-cv
      if (method === "PUT" && pathname === "/api/master-cv") {
        const body = await readJsonBody(req);
        if (!body || typeof body !== "object" || !body.identity) {
          return sendJson(res, 400, { ok: false, error: "Le Master CV doit contenir un objet 'identity'." });
        }
        const savedPath = saveMasterCv(body, cfg);
        return sendJson(res, 200, { ok: true, path: savedPath });
      }

      // POST /api/open — ouvre un dossier de candidature ou un fichier généré sur le PC
      if (method === "POST" && pathname === "/api/open") {
        const body = await readJsonBody(req);
        const folder = String(body.folder || "");
        const file = body.file ? String(body.file) : "";
        let target;
        if (folder === "__root__") {
          target = cfg.cvRoot;
        } else if (folder === "__background__") {
          target = cfg.backgroundDir;
        } else {
          target = file ? path.join(cfg.dossiersDir, folder, file) : path.join(cfg.dossiersDir, folder);
          if (!isInsideDir(cfg.dossiersDir, target)) {
            return sendJson(res, 403, { ok: false, error: "Chemin refusé hors du répertoire dossiers." });
          }
        }
        if (!fs.existsSync(target)) {
          return sendJson(res, 404, { ok: false, error: "Fichier ou dossier introuvable." });
        }
        openLocalPath(target);
        return sendJson(res, 200, { ok: true, opened: target });
      }

      // GET /health
      if (method === "GET" && (pathname === "/health" || pathname === "/sante")) {
        return sendJson(res, 200, { status: "ok", service: "benoits-usine-a-candidatures-ia-dashboard", cvRoot: cfg.cvRoot });
      }

      // Fichiers statiques
      let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, "");
      if (safePath.startsWith("/") || safePath.startsWith("\\")) safePath = safePath.slice(1);
      const filePath = path.join(PUBLIC_DIR, safePath || "index.html");

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": ext === ".png" || ext === ".ico" ? "public, max-age=86400" : "no-cache",
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      const indexPath = path.join(PUBLIC_DIR, "index.html");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
      fs.createReadStream(indexPath).pipe(res);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: String(err.message || err) });
    }
  });
}

// Exécution directe
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const cfg = loadConfig();
  const server = createDashboardServer(cfg);
  server.listen(cfg.dashboardPort, "127.0.0.1", () => {
    console.log(`Benoit's Usine à Candidatures IA — Tableau de bord local : http://127.0.0.1:${cfg.dashboardPort}`);
    console.log(`Répertoire CV_ROOT : ${cfg.cvRoot}`);
  });
}
