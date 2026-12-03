---
name: apply
description: Pipeline complet de candidature : enchaîne /analyze-offer → /tailor-cv → /cover-letter → /ats-score et dépose tout le dossier local prêt à envoyer.
---

# /apply — Pipeline complet de candidature

## Déroulement
Exécutez les 4 étapes en séquence sans interrompre l'utilisateur, **sauf si un hard gate bloquant majeur est détecté à l'étape 1** (auquel cas présentez le blocage et demandez confirmation avant de générer) :

1. **`/analyze-offer`** : analyse de l'offre, hard gates, benchmark salarial, score ATS initial, création de `<CV_ROOT>/dossiers/<Entreprise>/application.json` et `analysis.md`.
2. **`/tailor-cv`** : adaptation honnête du Master CV dans la langue de l'offre, génération DOCX (+ validation 1 page PDF si disponible), 0 tiret cadratin.
3. **`/cover-letter`** : rédaction de la lettre de motivation sans clichés dans la langue de l'offre et génération DOCX.
4. **`/ats-score`** : calcul du score ATS final, mise à jour de `application.json` (`ats_score_before`, `ats_score_after`, `status: "draft"`).

## Livrable final
Affichez en sortie :
- Le chemin du dossier local `<CV_ROOT>/dossiers/<Entreprise>/` et la liste des fichiers prêts
- Le score ATS avant → après
- L'état de la validation 1 page (ou le nombre de caractères si LibreOffice est absent)
- Un rappel que la candidature est visible et éditable dans le tableau de bord local (`npm run dashboard`).
