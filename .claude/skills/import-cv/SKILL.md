---
name: import-cv
description: Importe tous les documents déposés par l'utilisateur dans <CV_ROOT>/my-background/ (anciens CV, LinkedIn PDF, bilans, notes) pour construire ou enrichir son master-cv.json local.
---

# /import-cv — Entraînement du profil utilisateur

## Objectif
Transformer l'ensemble des documents bruts déposés par l'utilisateur dans `<CV_ROOT>/my-background/` en un fichier `<CV_ROOT>/master-cv.json` complet, structuré, chiffré et 100 % fidèle à son parcours.

## Étapes
1. Exécutez `node scripts/cv-cli.mjs list-background` et `node scripts/cv-cli.mjs master-get`.
2. Lisez **tous** les fichiers trouvés dans `<CV_ROOT>/my-background/` (`.md`, `.txt`, `.docx`, `.pdf`, etc.). Pour les fichiers `.docx`, vous pouvez extraire le texte avec un court script Node utilisant `lib/render.mjs` (`docxText`).
3. Si le dossier `my-background/` est vide, demandez à l'utilisateur d'y déposer ses CV / notes ou de coller son parcours dans le chat.
4. Consolidez les informations dans le schéma de `templates/sample-master-cv.json` :
   - `identity` (nom, titre <= 55 car., localisation, téléphone, email, github/linkedin, langues, disponibilité, âge optionnel)
   - `headings` & `labels` (dans la langue principale de l'utilisateur)
   - `theme` (conserver la palette existante ou demander la couleur souhaitée)
   - `summary` (3 à 4 lignes orientées impact)
   - `key_skills` (exactement 6 blocs `{ title, content }` denses et factuels)
   - `recent_ai_projects` (2 à 3 projets récents ou réalisations phares)
   - `career` (chronologique inverse, 2 à 4 puces XYZ chiffrées par poste)
   - `formation` (diplômes & certifications)
   - `skills_bank` (liste exhaustive de toutes les preuves, réalisations secondaires, budgets, outils et contextes qui serviront lors des adaptations de CV)
5. **Règle d'intégrité** : n'inventez aucun chiffre ni aucune expérience. Si des informations clés manquent (ex. disponibilité, contact, métriques d'impact), posez jusqu'à 3 questions précises avant d'enregistrer.
6. Écrivez le JSON temporaire puis sauvegardez via `node scripts/cv-cli.mjs master-set --file <temp.json>`.
7. Lancez un test de génération `node scripts/cv-cli.mjs build-cv --company "Master-Check" --data <master-cv.json>` pour vérifier que le Master CV rend proprement (et tient sur 1 page si LibreOffice + PyMuPDF sont présents).
