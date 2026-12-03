---
name: ats-score
description: Calcule de façon déterministe le score ATS avant/après d'un CV contre une offre, liste les mots-clés couverts/manquants et met à jour application.json.
---

# /ats-score — Audit ATS mécanique avant/après

## Étapes
1. Exécutez le scoring sur le Master CV (avant) et sur le CV DOCX généré (après) :
   - `node scripts/cv-cli.mjs ats-score --spec <offre.txt> --master`
   - `node scripts/cv-cli.mjs ats-score --spec <offre.txt> --cv "<chemin_du_CV.docx>"`
2. Présentez un tableau clair :
   - Score avant (`ats_score_before`) → Score après (`ats_score_after`) + gain
   - Mots-clés couverts vs mots-clés manquants
   - Pour chaque mot-clé manquant : distinguez **écart réel (ne pas inventer)** vs **oubli corrigeable honnêtement**.
3. Enregistrez `ats_score_before` et `ats_score_after` dans `<CV_ROOT>/dossiers/<Entreprise>/application.json` via `node scripts/cv-cli.mjs app-save --file <app.json>`.
