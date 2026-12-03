---
name: tailor-cv
description: Adapte le Master CV à une offre analysée, réécrit les puces selon la formule XYZ sans rien inventer, génère le DOCX (et PDF 1 page si LibreOffice + PyMuPDF sont présents).
---

# /tailor-cv — Adaptation sur mesure du CV (1 page A4)

## Étapes
1. Chargez le Master CV (`node scripts/cv-cli.mjs master-get`) et la fiche candidature (`node scripts/cv-cli.mjs app-list`).
2. Réalisez une **gap analysis** honnête entre l'offre et le Master CV (+ `skills_bank`) :
   - Ne jamais ajouter une technologie, certification ou responsabilité non vérifiée dans le Master CV.
   - Traduisez et adaptez intégralement `headings`, `labels`, `summary`, `key_skills`, `recent_ai_projects`, `career` et `formation` dans la **langue de l'offre**.
   - Utilisez la formule **Google XYZ** (*Accompli X, mesuré par Y, en faisant Z*) en intégrant naturellement les mots-clés ATS exacts de l'offre.
   - **Règles strictes** : 0 tiret cadratin (`—`), titre d'en-tête <= 55 caractères.
3. Écrivez le JSON adapté dans un fichier temporaire puis générez le CV :
   `node scripts/cv-cli.mjs build-cv --company "<Entreprise>" --data <tailored.json>`
4. Vérifiez la sortie JSON :
   - Si `emDashCount > 0` : remplacez tous les `—` et regénérez.
   - Si `pageInspectionAvailable: true` et `onePage: false` : raccourcissez les puces les moins prioritaires (en tenant compte de `overflowText`) et regénérez jusqu'à obtenir `onePage: true`.
   - Si LibreOffice/PyMuPDF ne sont pas installés : visez un volume total <= 4 200 caractères (`charCount`) pour garantir le maintien sur 1 page A4.
5. Présentez un résumé concis des choix de positionnement et le chemin du DOCX/PDF généré.
