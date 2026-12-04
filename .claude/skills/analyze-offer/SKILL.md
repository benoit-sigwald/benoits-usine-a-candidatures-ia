---
name: analyze-offer
description: Analyse une offre d'emploi (poste, entreprise, mots-clés ATS, hard gates, langue, fourchette de salaire sourcée) et enregistre application.json + analysis.md dans le dossier local de l'entreprise.
---

# /analyze-offer — Analyse stratégique d'offre d'emploi & benchmark salarial sourcé

## Étapes
1. Récupérez le Master CV via `node scripts/cv-cli.mjs master-get`.
2. Analysez l'offre fournie par l'utilisateur :
   - **Entreprise & Poste exact**
   - **Langue de l'offre** (`fr`, `en`, etc.) — déterminera la langue du CV et de la lettre
   - **Localisation & modalités** (hybride, remote, sur site)
   - **Hard gates (critères bloquants)** : certifications obligatoires, habilitations, langues exigées, années d'expérience, présence sur site. Signalez immédiatement tout blocage réel par rapport au Master CV.
   - **Mots-clés ATS** (techniques, métier, managériaux)
   - **Analyse du poste & de l'entreprise** : contexte business, maturité technique/organisationnelle, enjeux probables du recrutement, points de douleur du hiring manager
   - **Benchmark salarial sourcé (obligatoire)** :
     - Si la rémunération est indiquée dans l'offre, citez-la exactement.
     - Sinon (ou en complément), estimez la fourchette marché pour ce niveau de séniorité, ce secteur et cette géographie (salaire fixe, package total, et TJM si mission/freelance possible).
     - **Citez explicitement vos sources** (ex. Glassdoor, Levels.fyi, APEC, études Robert Walters / Michael Page / Hays / Silkhom, offres comparables vérifiées sur le web si votre client IA dispose d'un accès web, ou indiquez clairement `[Estimation marché]` si aucune donnée publique directe n'existe).
     - Expliquez les **facteurs d'ajustement** (taille d'entreprise, localisation, rareté des compétences, part variable/equity).
   - **Positionnement recommandé** : angle d'attaque et 3 preuves prioritaires tirées du Master CV / `skills_bank`
3. Calculez le score ATS de base (*avant* adaptation) :
   - Écrivez l'offre dans un fichier temporaire puis lancez `node scripts/cv-cli.mjs ats-score --spec <offre.txt> --master`.
4. Enregistrez la fiche dans `<CV_ROOT>/dossiers/<Entreprise>/application.json` via `node scripts/cv-cli.mjs app-save --file <app.json>` en structurant `salary_benchmark` ainsi :
   ```json
   "salary_benchmark": {
     "range_year_eur": "95 - 115 k",
     "package_year_eur": "110 - 135 k€ (fixe + variable)",
     "base_year_eur": "100 k",
     "day_rate": "850 - 950",
     "factors": "Rareté profil, localisation, périmètre management et part variable 15 %",
     "sources": "Étude Robert Walters 2026, Glassdoor France, Levels.fyi, offres comparables LinkedIn"
   }
   ```
   *(N'incluez que les champs pertinents pour le poste, mais renseignez toujours `factors` et `sources`.)*
5. Déposez également un fichier `analysis.md` lisible dans le dossier via `node scripts/cv-cli.mjs deposit --company "<Entreprise>" --files <analysis.md>` contenant l'analyse complète du poste, de l'entreprise, des hard gates, du benchmark salarial et de ses **sources**.
