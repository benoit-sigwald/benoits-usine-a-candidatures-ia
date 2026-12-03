// Graceful-degradation DOCX -> PDF conversion (LibreOffice) & 1-page validation (PyMuPDF),
// plus pure-Node DOCX XML text extraction (zero external dependencies required for core use).
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
export const PAGE_BOTTOM_PT = 826;

export function findSoffice(customPath = "") {
  const candidates = [
    customPath,
    process.env.SOFFICE_PATH,
    "C:/Program Files/LibreOffice/program/soffice.exe",
    "C:/Program Files (x86)/LibreOffice/program/soffice.exe",
    "/usr/bin/soffice",
    "/usr/local/bin/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

export async function findPythonWithPyMuPdf(customBin = "") {
  for (const bin of [customBin, process.env.PYTHON_BIN, "python3", "python"].filter(Boolean)) {
    try {
      await run(bin, ["-c", "import pymupdf"], { timeout: 15000 });
      return bin;
    } catch {
      // try next
    }
  }
  return null;
}

export async function tryConvertAndInspectPdf(docxPath, opts = {}) {
  const soffice = findSoffice(opts.sofficePath);
  if (!soffice) {
    return {
      pdfAvailable: false,
      pdfPath: null,
      reason: "LibreOffice non détecté (optionnel). Le fichier DOCX a bien été généré.",
    };
  }

  const outDir = dirname(docxPath);
  const pdfPath = join(outDir, basename(docxPath).replace(/\.docx$/i, ".pdf"));
  try {
    await run(soffice, ["--headless", "--convert-to", "pdf", "--outdir", outDir, docxPath], {
      timeout: 120000,
    });
  } catch (e) {
    return {
      pdfAvailable: false,
      pdfPath: null,
      reason: `Échec de conversion LibreOffice : ${e.message}`,
    };
  }

  if (!existsSync(pdfPath)) {
    return {
      pdfAvailable: false,
      pdfPath: null,
      reason: "LibreOffice n'a pas produit de fichier PDF.",
    };
  }

  const py = await findPythonWithPyMuPdf(opts.pythonBin);
  if (!py) {
    return {
      pdfAvailable: true,
      pdfPath,
      pageInspectionAvailable: false,
      reason: "PDF généré. Installez PyMuPDF (`pip install pymupdf`) pour mesurer automatiquement le débordement 1 page.",
    };
  }

  const pyScript = `
import sys, json, pymupdf
d = pymupdf.open(sys.argv[1])
blocks = [b for b in d[0].get_text("blocks") if b[4].strip()]
out = {
  "pages": d.page_count,
  "bottomY": round(max(b[3] for b in blocks), 1) if blocks else 0.0,
  "emDashCount": sum(p.get_text().count("\\u2014") for p in d),
  "overflowText": d[1].get_text()[:400].strip() if d.page_count > 1 else ""
}
print(json.dumps(out))
`;

  try {
    const { stdout } = await run(py, ["-c", pyScript, pdfPath], { timeout: 60000 });
    const parsed = JSON.parse(stdout);
    return {
      pdfAvailable: true,
      pdfPath,
      pageInspectionAvailable: true,
      pages: parsed.pages,
      onePage: parsed.pages === 1,
      bottomY: parsed.bottomY,
      slackPt: Math.round((PAGE_BOTTOM_PT - parsed.bottomY) * 10) / 10,
      emDashCount: parsed.emDashCount,
      overflowText: parsed.overflowText,
    };
  } catch (e) {
    return {
      pdfAvailable: true,
      pdfPath,
      pageInspectionAvailable: false,
      reason: `Inspection PyMuPDF échouée : ${e.message}`,
    };
  }
}

// Pure-Node DOCX zip reader (word/document.xml text runs).
export function docxRuns(docxPath) {
  const buf = readFileSync(docxPath);
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error(`${basename(docxPath)} n'est pas un fichier DOCX valide.`);
  let off = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const name = buf.toString("utf8", off + 46, off + 46 + nameLen);
    if (name === "word/document.xml") {
      const method = buf.readUInt16LE(off + 10);
      const compSize = buf.readUInt32LE(off + 20);
      const local = buf.readUInt32LE(off + 42);
      const lNameLen = buf.readUInt16LE(local + 26);
      const lExtraLen = buf.readUInt16LE(local + 28);
      const start = local + 30 + lNameLen + lExtraLen;
      const raw = buf.subarray(start, start + compSize);
      const xml = (method === 0 ? raw : inflateRawSync(raw)).toString("utf8");
      return [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]);
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`${basename(docxPath)} ne contient pas word/document.xml.`);
}

export const docxText = (p) => docxRuns(p).join(" ");
export const docxCharCount = (p) => docxRuns(p).join("").length;
export const docxEmDashCount = (p) => (docxRuns(p).join("").match(/\u2014/g) || []).length;
