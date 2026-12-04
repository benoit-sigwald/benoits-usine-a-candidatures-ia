# Guide d'installation & de personnalisation — Benoit's Usine à Candidatures IA

Ce guide explique pas à pas comment installer l'outil sur votre PC (Windows, macOS ou Linux), **entraîner votre assistant IA sur votre propre parcours** et **modifier le modèle de CV/lettre**.

---

## 1. Prérequis

- **Node.js 18+** ([nodejs.org](https://nodejs.org/)) — seule dépendance obligatoire.
- **Votre propre abonnement IA** avec un assistant capable de lire un dépôt local et d'exécuter des commandes :
  - **Claude Code** (abonnement Claude Pro / Max)
  - **Antigravity**
  - **Cursor** / **Windsurf** / **Codex CLI** / **GitHub Copilot Agent**
- **Optionnel (recommandé pour vérifier automatiquement que le CV tient sur 1 page PDF)** :
  - **LibreOffice** :
    - Windows : `winget install --id TheDocumentFoundation.LibreOffice -e`
    - macOS : `brew install --cask libreoffice`
    - Linux : `sudo apt install libreoffice`
  - **Python 3 + PyMuPDF** :
    - `pip install pymupdf`

> Sans LibreOffice ni PyMuPDF, tout fonctionne normalement (génération DOCX, score ATS, suivi local et tableau de bord). Seule la conversion PDF et la mesure de débordement 1 page sont désactivées.

---

## 2. Installation en 3 commandes

```bash
git clone https://github.com/benoit-sigwald/benoits-usine-a-candidatures-ia.git
cd benoits-usine-a-candidatures-ia
npm install
npm run setup
```

L'assistant `npm run setup` :
1. Vous demande où créer votre répertoire CV local (par défaut `~/CV-Analyser`).
2. Crée les dossiers `my-background/`, `assets/`, `dossiers/` et un `master-cv.json` d'exemple.
3. Écrit la configuration dans `.env` (ignoré par Git).
4. Place un raccourci **`Open-CV-Tracker.bat`** (Windows) / **`Open-CV-Tracker.command`** (macOS/Linux) directement dans votre répertoire CV pour lancer la page web de suivi en un double-clic.
5. Vérifie l'état de vos outils optionnels (`npm run health`).

---

## 3. Connecter votre assistant IA (zéro MCP requis)

Vous n'avez **aucun serveur MCP** ni aucune base de données à configurer :
- Ouvrez simplement le dossier cloné `benoits-usine-a-candidatures-ia` dans **Claude Code**, **Antigravity**, **Cursor** ou **Codex**.
- Votre assistant lit automatiquement `AGENTS.md`, `CLAUDE.md` et les skills dans `.claude/skills/`.
- Il appelle la CLI locale (`node scripts/cv-cli.mjs ...`) pour toutes les opérations déterministes (génération DOCX, scoring ATS, sauvegarde dans vos dossiers locaux).

---

## 4. Entraîner le modèle sur VOTRE profil (Onboarding)

Pour que votre IA produise des CV percutants et 100 % fidèles à votre réalité (sans rien inventer), fournissez-lui un maximum de matière brute :

### Étape A — Déposez tous vos documents dans `my-background/`
Ouvrez votre dossier local `<CV_ROOT>/my-background/` (accessible aussi depuis le bouton **Mes documents** du tableau de bord) et déposez-y tout ce qui décrit votre parcours :
- Votre ou vos CV actuels (`.docx`, `.pdf`, `.txt`, `.md`)
- Votre export PDF LinkedIn (*Plus → Enregistrer au format PDF*)
- Vos bilans annuels, comptes-rendus de réalisations chiffrées, présentations de projets, anciennes lettres de motivation
- Un fichier texte libre `notes-perso.md` précisant : postes visés, fourchette salariale cible, zones géographiques, contraintes (télétravail, préavis, langues), points forts à mettre en avant et choses à ne plus faire.

*(Optionnel)* Déposez votre photo de profil dans `<CV_ROOT>/assets/photo.jpg`.

### Étape B — Lancez l'import automatique
Dans votre assistant IA, tapez simplement :

```text
/import-cv
```

L'assistant va :
1. Lister et lire tous les fichiers présents dans `<CV_ROOT>/my-background/`.
2. Extraire votre identité, votre résumé, vos 6 blocs de compétences clés, vos projets récents, votre parcours chiffré, vos formations/certifications et votre `skills_bank` (banque de preuves et résultats).
3. Vous poser 2 à 3 questions ciblées si des chiffres d'impact ou des contraintes manquent.
4. Enregistrer le résultat dans `<CV_ROOT>/master-cv.json`.

### Étape C — Affinez votre profil au fil des candidatures
- Vous pouvez modifier `<CV_ROOT>/master-cv.json` à tout moment depuis le bouton **Master CV** du tableau de bord local.
- Dès que vous ajoutez une nouvelle réalisation ou une nouvelle certification, ajoutez-la dans `skills_bank` ou `career` : toutes vos prochaines candidatures en bénéficieront automatiquement.

---

## 5. Modifier le modèle (Template CV & Lettre)

Vous pouvez personnaliser le design sur deux niveaux :

### Niveau 1 — Personnalisation rapide (sans toucher au code)
Dans votre fichier `<CV_ROOT>/master-cv.json`, modifiez les blocs `theme`, `headings` et `labels` :

```json
"theme": {
  "primaryColor": "1F4E79",
  "accentColor": "2E75B6",
  "cellFill": "F2F4F8",
  "paleText": "D5E8F0",
  "font": "Calibri"
},
"headings": {
  "skills": "Compétences clés",
  "projects": "Projets marquants",
  "career": "Parcours professionnel",
  "formation": "Formation & certifications"
}
```

Exemples de palettes sobres :
- **Bleu exécutif (défaut)** : `primaryColor: "1F4E79"`, `accentColor: "2E75B6"`
- **Anthracite moderne** : `primaryColor: "1E293B"`, `accentColor: "475569"`
- **Vert forêt** : `primaryColor: "14532D"`, `accentColor: "15803D"`
- **Bordeaux direction** : `primaryColor: "6B1D2F"`, `accentColor: "9D2B48"`

### Niveau 2 — Personnalisation avancée de la mise en page
Tout le rendu DOCX est géré dans deux fichiers courts et lisibles :
- **`scripts/generate-cv.mjs`** :
  - Bandeau d'en-tête et position/taille de la photo flottante (lignes 64–133)
  - Grille de compétences clés en 3 colonnes (lignes 141–180)
  - Tableau de carrière 2 colonnes (colonne gauche dates/entreprise + filet vertical + puces à droite)
  - Marges A4 en twips (`margin: { top: 142, right: 720, bottom: 300, left: 720 }`)
- **`scripts/generate-letter.mjs`** :
  - Bandeau couleur assorti au CV, objet en gras (`Re:` / `Objet :`), paragraphes justifiés et signature.

Pour tester immédiatement vos modifications sur le modèle :

```bash
node scripts/cv-cli.mjs build-cv --company "Test-Template" --data "<chemin_vers>/master-cv.json"
```

---

## 6. Utiliser le tableau de bord local

Lancez le serveur local :

```bash
npm run dashboard
```

Ou double-cliquez sur **`Open-CV-Tracker.bat`** (Windows) / **`Open-CV-Tracker.command`** (macOS/Linux) dans votre répertoire CV.

Le tableau de bord s'ouvre sur **`http://127.0.0.1:3456`** et permet de :
- Visualiser tous vos dossiers de candidature (KPIs, scores ATS, rémunération cible, statuts).
- Filtrer par statut (`Accords`, `Entretiens`, `En attente`, `Brouillons`, `Rejetés`) et rechercher en temps réel.
- Cliquer sur une ligne pour **éditer le statut, la prochaine date d'entretien et vos notes** (sauvegarde instantanée dans `application.json`).
- **Ouvrir directement le dossier local ou les fichiers DOCX/PDF** de chaque candidature.
- Consulter et éditer votre **`master-cv.json`**.

---

## 7. Vérifier son installation

```bash
npm run health
npm test
```
