# AGENTS.md — Instructions pour votre assistant IA (Benoit's Usine à Candidatures IA)

Ce dépôt implémente un pipeline local **zéro-DB et zéro-MCP** pour analyser des offres d'emploi, adapter un CV A4 1 page, rédiger une lettre de motivation et suivre les candidatures sur le PC de l'utilisateur.

## Principes directeurs

1. **Zéro invention** : ne jamais inventer une compétence, une certification, un titre ou un chiffre absent du `master-cv.json` ou des documents de `<CV_ROOT>/my-background/`. En cas de doute, poser la question à l'utilisateur.
2. **Séparation des rôles** :
   - **Vous (l'assistant IA)** assurez l'intelligence : analyse d'offre, gap analysis, réécriture orientée résultats (formule XYZ : *Accompli X mesuré par Y grâce à Z*), ton de la lettre, arbitrage de coupes si le CV dépasse 1 page.
   - **La CLI locale (`node scripts/cv-cli.mjs`)** assure les étapes mécaniques : lecture/écriture JSON, génération DOCX, conversion PDF + mesure 1 page (si LibreOffice + PyMuPDF disponibles), scoring ATS par tokens exacts.
3. **Langue des livrables** : toujours générer le CV et la lettre de motivation dans la **langue de l'offre d'emploi** (FR, EN, etc.), en adaptant `headings` et `labels` du JSON.
4. **Règles de qualité du CV** :
   - Format strict **1 page A4**. Si `onePage: false`, raccourcir les puces les moins pertinentes et relancer `build-cv`.
   - **0 tiret cadratin (`—`)** dans le CV et la lettre (privilégier `:`, `·` ou des phrases courtes).
   - Titre d'en-tête <= 55 caractères pour tenir sur une seule ligne.

## Commandes CLI locales (`node scripts/cv-cli.mjs`)

| Commande | Usage |
|---|---|
| `health` | Vérifie `<CV_ROOT>`, `master-cv.json`, photo et outils optionnels |
| `list-background` | Liste tous les documents déposés par l'utilisateur dans `<CV_ROOT>/my-background/` |
| `master-get` | Lit `<CV_ROOT>/master-cv.json` |
| `master-set --file <json>` | Enregistre le nouveau `<CV_ROOT>/master-cv.json` |
| `build-cv --company <Nom> --data <cv.json>` | Génère le CV DOCX (+ PDF & mesure 1 page si disponibles) dans `<CV_ROOT>/dossiers/<Nom>/` |
| `build-letter --company <Nom> --body <letter.txt>` | Génère la lettre DOCX (+ PDF si disponible) dans `<CV_ROOT>/dossiers/<Nom>/` |
| `ats-score --spec <offre.txt> --cv <cv.docx\|cv.json>` | Calcule le score ATS (mots-clés couverts / manquants) |
| `ats-score --spec <offre.txt> --master` | Calcule le score ATS de base sur le Master CV |
| `app-list` | Liste toutes les candidatures enregistrées |
| `app-save --file <application.json>` | Crée ou met à jour `<CV_ROOT>/dossiers/<Entreprise>/application.json` |
| `deposit --company <Nom> --files <f1,f2>` | Copie des fichiers supplémentaires (ex. `analysis.md`) dans le dossier de l'entreprise |

## Workflows disponibles (`.claude/skills/`)

- `/import-cv` — `.claude/skills/import-cv/SKILL.md`
- `/analyze-offer` — `.claude/skills/analyze-offer/SKILL.md`
- `/tailor-cv` — `.claude/skills/tailor-cv/SKILL.md`
- `/cover-letter` — `.claude/skills/cover-letter/SKILL.md`
- `/ats-score` — `.claude/skills/ats-score/SKILL.md`
- `/apply` — `.claude/skills/apply/SKILL.md`
