// Génère un CV A4 1 page (DOCX) au format exécutif configurable via cv.theme / cv.headings / cv.labels.
// Usage : node scripts/generate-cv.mjs --data <cv.json> [--photo <photo.jpg>] --out <cv.docx>
import fs from "node:fs";
import path from "node:path";
import {
  BorderStyle, Document, HorizontalPositionRelativeFrom, ImageRun, LineRuleType, Packer,
  Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun,
  TextWrappingType, VerticalAlign, VerticalPositionRelativeFrom, WidthType,
} from "docx";

const args = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) { args[argv[i].slice(2)] = argv[i + 1]; i++; }
  }
}
if (!args.data || !args.out) {
  console.error("Usage: node scripts/generate-cv.mjs --data <cv.json> [--photo <photo.jpg>] --out <file.docx>");
  process.exit(1);
}

const cv = JSON.parse(fs.readFileSync(args.data, "utf8"));

const H = {
  skills: "Compétences clés",
  projects: "Projets récents",
  career: "Parcours professionnel",
  formation: "Formation & certifications",
  ...(cv.headings ?? {}),
};
const L = {
  languages: "LANGUES",
  availability: "Disponibilité",
  age: "Âge",
  ...(cv.labels ?? {}),
};

const theme = cv.theme ?? {};
const BLUE = (theme.primaryColor || "1F4E79").replace(/^#/, "");
const RULE_BLUE = (theme.accentColor || "2E75B6").replace(/^#/, "");
const CELL_FILL = (theme.cellFill || "F2F4F8").replace(/^#/, "");
const PALE = (theme.paleText || "D5E8F0").replace(/^#/, "");
const FONT = theme.font || "Calibri";
const DATE_GRAY = "595959";
const SEP_GRAY = "BFBFBF";

const NO_BORDER = { style: BorderStyle.NIL, size: 0, color: "FFFFFF" };
const NO_BORDERS = {
  top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER,
  insideHorizontal: NO_BORDER, insideVertical: NO_BORDER,
};

const run = (text, opts = {}) => new TextRun({ text: String(text ?? ""), font: FONT, size: 19, ...opts });

const sectionTitle = (text) =>
  new Paragraph({
    spacing: { before: 140, after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: RULE_BLUE, space: 2 } },
    children: [run(String(text).toUpperCase(), { bold: true, color: BLUE, size: 22 })],
  });

// Photo flottante à droite du bandeau d'en-tête (optionnelle)
const anchorChildren = [];
if (args.photo && fs.existsSync(args.photo)) {
  const ext = path.extname(args.photo).replace(".", "").toLowerCase();
  anchorChildren.push(new ImageRun({
    type: ext === "png" ? "png" : "jpg",
    data: fs.readFileSync(args.photo),
    transformation: { width: 58, height: 69 },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, offset: 5934075 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 180975 },
      wrap: { type: TextWrappingType.NONE },
      allowOverlap: true, behindDocument: false, layoutInCell: true,
    },
  }));
}
const photoAnchor = new Paragraph({
  spacing: { before: 0, after: 0, line: 276, lineRule: LineRuleType.AUTO },
  children: [run("", { size: 22 }), ...anchorChildren],
});

// Bandeau d'en-tête (6300 + 3060 DXA)
const headerShading = { fill: BLUE, type: ShadingType.CLEAR };
const headerCell = (children, margins) =>
  new TableCell({
    children, borders: NO_BORDERS, shading: headerShading,
    verticalAlign: VerticalAlign.CENTER, margins,
  });

const identity = cv.identity ?? {};
const titleStr = String(identity.title || "");
const TITLE_WIDTH_PT = 287;
const titleWidth = (halfPoints) => titleStr.length * (halfPoints / 2) * 0.52;
let titleSize = 19;
while (titleSize > 16 && titleWidth(titleSize) > TITLE_WIDTH_PT) titleSize--;
if (titleWidth(titleSize) > TITLE_WIDTH_PT) {
  console.warn(`WARN: le titre d'en-tête fait ${titleStr.length} caractères et risque de passer sur 2 lignes (viser <= 55 car.).`);
}

const contactParts = [identity.location, identity.phone, identity.email, identity.github].filter(Boolean);
const headerLeft = [
  new Paragraph({ children: [run(identity.name || "Prénom NOM", { bold: true, size: 32, color: "FFFFFF" })], spacing: { after: 20 } }),
  new Paragraph({ children: [run(titleStr, { size: titleSize, color: "FFFFFF" })], spacing: { after: 20 } }),
  new Paragraph({ children: [run(contactParts.join(" · "), { size: 16, color: PALE })] }),
];

const headerMid = [];
if (identity.languages) {
  headerMid.push(new Paragraph({ children: [run(L.languages, { bold: true, size: 18, color: "FFFFFF" })], spacing: { after: 20 } }));
  headerMid.push(new Paragraph({ children: [run(identity.languages, { size: 16, color: PALE })], spacing: { after: 20 } }));
}
if (identity.availability) {
  headerMid.push(new Paragraph({
    children: [run(`${L.availability} `, { bold: true, size: 18, color: "FFFFFF" }), run(identity.availability, { size: 16, color: PALE })],
    spacing: { after: 20 },
  }));
}
if (identity.age) {
  headerMid.push(new Paragraph({
    children: [run(`${L.age} `, { bold: true, size: 18, color: "FFFFFF" }), run(identity.age, { size: 16, color: PALE })],
    spacing: { after: 0 },
  }));
}
if (headerMid.length === 0) headerMid.push(new Paragraph({ children: [] }));

const header = new Table({
  width: { size: 9360, type: WidthType.DXA },
  layout: TableLayoutType.FIXED,
  borders: NO_BORDERS,
  columnWidths: [6300, 3060],
  rows: [new TableRow({
    height: { value: 1000, rule: "atLeast" },
    children: [
      headerCell(headerLeft, { top: 20, bottom: 20, left: 360, right: 200 }),
      headerCell(headerMid, { top: 20, bottom: 20, left: 200, right: 200 }),
    ],
  })],
});

const summary = new Paragraph({
  spacing: { before: 160, after: 120 },
  children: [run(cv.summary || "", { size: 20 })],
});

// Grille de compétences clés (3 colonnes x 2 lignes)
const skillCell = (skill = { title: "", content: "" }) =>
  new TableCell({
    borders: NO_BORDERS, verticalAlign: VerticalAlign.TOP,
    shading: { fill: CELL_FILL, type: ShadingType.CLEAR },
    margins: { top: 70, bottom: 70, left: 140, right: 140 },
    children: [
      new Paragraph({ children: [run(skill.title, { bold: true, size: 20, color: BLUE })], spacing: { after: 40 } }),
      new Paragraph({ children: [run(skill.content, { size: 18, color: "000000" })] }),
    ],
  });
const gapCell = (spacing = {}) =>
  new TableCell({
    borders: NO_BORDERS, margins: { top: 0, bottom: 0, left: 0, right: 0 },
    children: [new Paragraph({ spacing, children: [] })],
  });
const skillRow = (skills, height) =>
  new TableRow({
    ...(height ? { height: { value: height, rule: "atLeast" } } : {}),
    children: [skillCell(skills[0]), gapCell(), skillCell(skills[1]), gapCell(), skillCell(skills[2])],
  });
const spacerRow = () =>
  new TableRow({
    children: [gapCell({ after: 20 }), gapCell(), gapCell({ after: 20 }), gapCell(), gapCell({ after: 20 })],
  });

const keySkills = Array.isArray(cv.key_skills) ? cv.key_skills : [];
const skillRows = [];
if (keySkills.length >= 3) skillRows.push(skillRow(keySkills.slice(0, 3), 387));
if (keySkills.length >= 6) {
  skillRows.push(spacerRow());
  skillRows.push(skillRow(keySkills.slice(3, 6)));
}
const skillsGrid = skillRows.length
  ? new Table({
      width: { size: 10590, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      columnWidths: [3525, 270, 3360, 345, 3090],
      rows: skillRows,
    })
  : null;

// Projets récents
const projects = (cv.recent_ai_projects ?? []).map((p) =>
  new Paragraph({
    spacing: { before: 0, after: 90 },
    children: [run(`${p.company}: `, { bold: true, size: 20, color: BLUE }), run(p.description, { size: 20, color: "000000" })],
  })
);

// Parcours professionnel
const roleRuns = (role = "") => {
  const i = role.indexOf("(");
  if (i === -1) return [run(role, { bold: true, size: 21, color: BLUE })];
  return [
    run(role.slice(0, i), { bold: true, size: 21, color: BLUE }),
    run(role.slice(i), { bold: true, size: 19, color: BLUE }),
  ];
};
const bulletPara = (text) =>
  new Paragraph({
    spacing: { before: 0, after: 60, line: 240, lineRule: LineRuleType.AUTO },
    indent: { left: 360, hanging: 240 },
    tabStops: [{ type: "left", position: 360 }],
    children: [run("•\t", { size: 20 }), run(text, { size: 19, color: "000000" })],
  });
const careerRows = (cv.career ?? []).map((job) =>
  new TableRow({
    children: [
      new TableCell({
        verticalAlign: VerticalAlign.TOP,
        borders: { ...NO_BORDERS, right: { style: BorderStyle.SINGLE, size: 6, color: RULE_BLUE } },
        margins: { top: 40, bottom: 70, left: 0, right: 160 },
        children: [
          new Paragraph({ children: [run(job.company, { bold: true, size: 20, color: BLUE })], spacing: { after: 40 } }),
          new Paragraph({ children: [run(job.dates, { italics: true, size: 18, color: DATE_GRAY })], spacing: { after: 40 } }),
          new Paragraph({ children: [run(job.location, { italics: true, size: 18, color: DATE_GRAY })] }),
        ],
      }),
      new TableCell({
        verticalAlign: VerticalAlign.TOP,
        borders: NO_BORDERS,
        margins: { top: 40, bottom: 70, left: 200, right: 0 },
        children: [
          new Paragraph({ children: roleRuns(job.role), spacing: { after: 40 } }),
          ...(job.bullets ?? []).map(bulletPara),
        ],
      }),
    ],
  })
);
const career = new Table({
  width: { size: 10380, type: WidthType.DXA },
  layout: TableLayoutType.FIXED,
  borders: NO_BORDERS,
  columnWidths: [1980, 8400],
  rows: careerRows,
});

// Formation & certifications
const SEP_LINE = { style: BorderStyle.SINGLE, size: 4, color: SEP_GRAY };
const formationCell = (children) =>
  new TableCell({
    children, verticalAlign: VerticalAlign.CENTER,
    shading: { fill: CELL_FILL, type: ShadingType.CLEAR },
    margins: { top: 55, bottom: 55, left: 140, right: 140 },
    borders: { ...NO_BORDERS, top: SEP_LINE, bottom: SEP_LINE },
  });
const formationRows = (cv.formation ?? []).map((f) =>
  new TableRow({
    children: [
      formationCell([new Paragraph({ children: [run(f.label, { bold: true, size: 19, color: BLUE })] })]),
      formationCell([new Paragraph({ children: [run(f.content, { size: 18, color: "000000" })] })]),
    ],
  })
);
const formation = new Table({
  width: { size: 10470, type: WidthType.DXA },
  layout: TableLayoutType.FIXED,
  borders: NO_BORDERS,
  columnWidths: [1410, 9060],
  rows: formationRows,
});

const children = [photoAnchor, header, summary];
if (skillsGrid) children.push(sectionTitle(H.skills), skillsGrid);
if (projects.length) children.push(sectionTitle(H.projects), ...projects);
if (careerRows.length) children.push(sectionTitle(H.career), career);
if (formationRows.length) children.push(sectionTitle(H.formation), formation);

const doc = new Document({
  styles: { default: { document: { run: { font: FONT } } } },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 142, right: 720, bottom: 300, left: 720 },
      },
    },
    children,
  }],
});

fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(args.out, buffer);
console.log(`OK: ${args.out} (${buffer.length} bytes)`);
