# Benoit's Usine à Candidatures IA

Un pipeline **100 % local, zéro base de données et zéro MCP** pour industrialiser vos candidatures avec **votre propre abonnement IA** (Claude Code, Antigravity, Cursor, Codex, etc.) :

- **Analyse d'offre** : extraction des mots-clés ATS, détection des critères bloquants (*hard gates*), langue de l'offre, analyse entreprise et benchmark salarial.
- **CV sur mesure 1 page (DOCX)** : généré de manière déterministe à partir de votre `master-cv.json` (avec validation automatique 1 page si LibreOffice + PyMuPDF sont installés).
- **Lettre de motivation assortie (DOCX)** : ton direct, sans formules convenues, dans la langue de l'offre.
- **Score ATS déterministe** : comparaison avant/après sur flux de tokens exacts.
- **Tableau de bord local** : interface web exécutée directement sur votre PC (`http://127.0.0.1:3456`) pour suivre vos candidatures, modifier statuts/notes et ouvrir vos dossiers locaux en un clic.

---

## Architecture 100 % locale

Aucune donnée personnelle ne quitte votre ordinateur pour un serveur tiers : tout est stocké sous forme de fichiers lisibles dans votre répertoire local (par défaut `~/CV-Analyser`) :

```text
~/CV-Analyser/
├── master-cv.json                 # Votre profil maître structuré + banque de réalisations
├── my-background/                 # Déposez ici TOUS vos anciens CV, PDF LinkedIn, bilans, notes
├── assets/
│   └── photo.jpg                  # Photo de profil optionnelle pour le CV
├── Open-CV-Tracker.bat/.command   # Raccourci 1-clic pour ouvrir le tableau de bord local
└── dossiers/
    └── <Entreprise>/
        ├── application.json       # Métadonnées de suivi (statut, ATS, rému, notes, RDV)
        ├── CV_<Nom>_<Entreprise>.docx (+ .pdf)
        ├── Lettre_<Nom>_<Entreprise>.docx (+ .pdf)
        └── analysis.md            # Analyse de l'offre et audit ATS
```

---

## Démarrage rapide

```bash
git clone https://github.com/benoit-sigwald/benoits-usine-a-candidatures-ia.git
cd benoits-usine-a-candidatures-ia
npm install
npm run setup
```

1. **Déposez votre historique** (anciens CV, export LinkedIn, notes de projets) dans `~/CV-Analyser/my-background/`.
2. **Ouvrez ce dépôt** dans votre assistant IA (Claude Code, Antigravity, Cursor, Codex...).
3. **Entraînez votre profil** en lançant `/import-cv`.
4. **Candidatez** en collant une offre d'emploi et en lançant `/apply`.
5. **Suivez vos candidatures** avec `npm run dashboard` (ou en double-cliquant sur `Open-CV-Tracker.bat` / `.command` dans `~/CV-Analyser`).

Consultez **[INSTALL.md](./INSTALL.md)** pour le guide complet d'installation, la personnalisation du modèle DOCX et l'entraînement de votre IA.

---

## Commandes IA (Skills)

| Commande | Rôle |
|---|---|
| `/import-cv` | Lit tous les documents déposés dans `my-background/` et construit votre `master-cv.json` |
| `/analyze-offer` | Analyse une offre (mots-clés ATS, hard gates, entreprise, rému) et crée `application.json` |
| `/tailor-cv` | Adapte votre CV à l'offre et génère le DOCX (+ PDF 1 page si disponible) |
| `/cover-letter` | Rédige la lettre de motivation assortie et génère le DOCX |
| `/ats-score` | Calcule le score ATS avant/après de façon mécanique |
| `/apply` | Enchaîne automatiquement tout le pipeline sur une offre |

---

## Crédits & Licence

Conçu par [Arx Consulting](https://arx-consulting.com). Distribué sous licence **MIT** (le code uniquement — vos CV restent 100 % privés sur votre PC).
