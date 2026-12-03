---
name: cover-letter
description: Rédige une lettre de motivation directe et sans clichés dans la langue de l'offre, puis génère le fichier DOCX assorti au CV.
---

# /cover-letter — Lettre de motivation à fort impact

## Règles de rédaction
1. **Langue** : exactement celle de l'offre d'emploi.
2. **Accroche directe** : interdits absolus aux formules convenues (*"C'est avec un vif intérêt..."*, *"I am writing to express my interest..."*, *"Dynamique et passionné..."*). Attaquez dès la 1re phrase par le problème métier réel de l'entreprise et la preuve que vous l'avez déjà résolu.
3. **Structure (250 à 320 mots max, 1 page aérée)** :
   - Ligne 1 : `Objet : <Poste> — <Entreprise>` (ou `Re: <Role> — <Company>` en anglais — sans tiret cadratin, utilisez `:` ou `-`)
   - Paragraphe 1 : accroche orientée enjeu entreprise
   - 3 puces (`- ...`) de preuves chiffrées directement alignées sur les priorités du poste
   - Paragraphe court de projection (ce que vous apportez dès les 90 premiers jours) + appel à l'action sobre
   - Dernière ligne : nom complet du candidat (mis en gras automatiquement par le générateur)
4. **0 tiret cadratin (`—`)**.

## Génération
1. Écrivez le texte brut dans un fichier temporaire `letter.txt`.
2. Lancez : `node scripts/cv-cli.mjs build-letter --company "<Entreprise>" --body <letter.txt>`
3. Mettez à jour `cover_letter` dans `application.json` via `node scripts/cv-cli.mjs app-save --file <app.json>`.
