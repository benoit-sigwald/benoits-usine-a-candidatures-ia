---
name: analyze-offer
description: Analyse une offre d'emploi (texte collé ou fichier), extrait les mots-clés ATS, les hard gates, la langue, le benchmark salarial et enregistre application.json dans le dossier local de l'entreprise.
---

# /analyze-offer — Analyse stratégique d'offre d'emploi

## Étapes
1. Récupérez le Master CV via `node scripts/cv-cli.mjs master-get`.
2. Analysez l'offre fournie par l'utilisateur :
   - **Entreprise & Poste exact**
   - **Langue de l'offre** (`fr`, `en`, etc.) — déterminera la langue du CV et de la lettre
   - **Localisation & modalités** (hybride, remote, sur site)
   - **Hard gates (critères bloquants)** : certifications obligatoires, habilitations, langues exigées, années d'expérience, présence sur site. Signalez immédiatement tout blocage réel par rapport au Master CV.
   - **Mots-clés ATS** (techniques, métier, managériaux)
   - **Analyse entreprise** : contexte, enjeux probables du recrutement, points de douleur du hiring manager
   - **Benchmark salarial estimé** (fourchette marché + cohérence profil)
   - **Positionnement recommandé** : angle d'attaque et 3 preuves prioritaires tirées du Master CV / `skills_bank`
3. Calculez le score ATS de base (*avant* adaptation) :
   - Écrivez l'offre dans un fichier temporaire puis lancez `node scripts/cv-cli.mjs ats-score --spec <offre.txt> --master`.
4. Enregistrez la fiche dans `<CV_ROOT>/dossiers/<Entreprise>/application.json` via `node scripts/cv-cli.mjs app-save --file <app.json>` avec :
   `company`, `role`, `location`, `lang`, `job_spec`, `keywords`, `hard_gates`, `positioning`, `company_analysis`, `salary_benchmark`, `ats_score_before`, `status: "draft"`.
5. Déposez également un fichier `analysis.md` lisible dans le dossier via `node scripts/cv-cli.mjs deposit --company "<Entreprise>" --files <analysis.md>`.
