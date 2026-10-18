# FLEETWISE — démonstration V2

Maquette interactive de gestion du parc automobile public et parapublic, pensée pour le Burkina Faso : véhicules appartenant à une organisation, mis à disposition d’une autre, conduits par des chauffeurs autorisés et réparés par des garages agréés. Interface 100 % en français, montants en FCFA, dates au format JJ/MM/AAAA, fuseau Africa/Ouagadougou.

> **Démonstration — données fictives.** Aucun backend, aucune authentification réelle, aucun envoi externe. Les organisations, personnes, immatriculations (`DM-xxxx-BF`), codes d’inventaire (`DEMO-…`) et montants sont inventés. « FLEETWISE » est un nom de travail.

Le cahier des charges initial est dans [`docs/SPEC.md`](docs/SPEC.md) ; la V2 suit l’audit « Démo V2 » (priorité au véhicule automobile, six profils, circuits d’affectation et de réparation).

## Lancer la démonstration

**Sans installation** : ouvrir `livraison/fleetwise-demo.html` dans Chrome, Edge, Firefox ou Safari (double-clic, fonctionne hors connexion). Le fichier contient tout : code, données et photos.

**En développement** (Node.js 20+) :

```bash
npm install
npm run dev              # http://localhost:5221
npm run build            # vérification TypeScript + build dans dist/
npm run lint             # oxlint
npm run build:livraison  # régénère livraison/fleetwise-demo.html
```

La page d’entrée propose les six profils et le parcours conseillé. **Réinitialiser les données** (page d’entrée ou Administration → Paramètres de démonstration) remet la démonstration à zéro avant une présentation.

## Les six profils

Les six profils partagent un seul jeu de données ; chacun a son tableau de bord, son menu et ses droits. Une action faite dans un espace apparaît immédiatement dans les autres.

| Profil | Personne fictive | Ce qu’il fait |
| --- | --- | --- |
| **A — Gestionnaire central** | Aminata Kaboré, DCPA | Pilotage global : parc de toutes les organisations, affectations en attente, entretiens en retard, devis en attente, écarts facture/devis, incidents graves, immobilisations longues, dépenses, rapports, journal |
| **B — Organisation propriétaire** | Issouf Ouédraogo, Ministère des Infrastructures (aussi chauffeur) | Enregistre ses véhicules (code d’inventaire saisi tel quel), QR code, propose des affectations, approuve les devis, valide les dépassements, immobilisation, sortie du parc, import CSV |
| **C — Organisation bénéficiaire** | Mariam Sawadogo, DRE du Centre-Nord (aussi propriétaire de son petit parc) | Accepte ou refuse les affectations (motif obligatoire), états des lieux de remise et de restitution, responsable local, chauffeurs autorisés, pannes, garage, approbation dans sa délégation, réception des travaux |
| **D — Chauffeur** | Boukary Compaoré, DRE-CN | Interface mobile : son véhicule, inspection avant départ, début et fin de déplacement, déclaration de panne avec photo, historique |
| **E — Garage** | Salif Kiemtoré, Garage Wendpanga | Tableau de bord par étape, recherche par QR (scan simulé), réception, diagnostic, devis détaillé, travaux, pièces, facture, difficultés |
| **F — Administrateur plateforme** | Judith Somé | Organisations, comptes et rôles, garages et validation, matrice des droits, accès exceptionnel motivé et tracé, paramètres de démonstration |

Un compte multi-rôles change de contexte depuis le menu du profil (en haut à droite) ; les droits ne se cumulent pas, seul le rôle actif s’applique, et le rôle et l’organisation actifs restent affichés.

## Parcours de démonstration (15 étapes)

Le véhicule du scénario est **VEH-0001** (Hilux du Ministère des Infrastructures, sans affectation). Le parcours est rappelé sur la page d’entrée.

1. **A** ouvre la fiche VEH-0001.
2. **B** propose une affectation à la DRE-CN (plafond de délégation, réception des travaux par le bénéficiaire).
3. **C** accepte, puis réalise l’état des lieux de remise : l’affectation devient active, la propriété reste au MI.
4. **C** désigne Boukary Compaoré chauffeur autorisé.
5. **D** choisit VEH-0001, fait l’inspection avant départ et démarre le déplacement (destination, motif, nombre de passagers).
6. **D** termine le déplacement ; un kilométrage de retour inférieur au départ est refusé.
7. **D** déclare une panne, avec photo facultative : un incident et une demande de réparation sont créés.
8. **C** voit l’incident et confie le dossier à un garage autorisé ; le véhicule passe en maintenance et le chauffeur ne peut plus démarrer.
9. **E** réceptionne le véhicule, saisit le diagnostic puis un devis détaillé (références, quantités, prix unitaires, main-d’œuvre, délai). Aucun bouton d’approbation ne lui est proposé.
10. **C** approuve le devis (dans sa délégation ; au-delà, seul le propriétaire peut).
11. **E** démarre les travaux et déclare la fin avec une facture supérieure au devis.
12. **C** voit le dépassement et son montant ; la réception est bloquée.
13. **B** valide le dépassement (ou le conteste).
14. **C** réceptionne les travaux : dossier clôturé, dépense créée, véhicule remis en service.
15. **A** retrouve sur la fiche tout l’historique : affectation, déplacement, inspection, panne, devis, facture, coûts et journal.

Ce parcours est vérifié automatiquement de bout en bout (31 contrôles, ordinateur et mobile), ainsi que l’accès aux pages de chaque profil.

## Compte rendu

### Réellement fonctionnel dans la démonstration

Toutes ces fonctions modifient les données, se propagent aux autres profils et sont conservées après rechargement (stockage du navigateur).

- **Profils et droits** : six espaces distincts, menus et tableaux de bord propres, page d’accès refusé, changement de contexte des comptes multi-rôles. Les droits sont **vérifiés par le moteur avant chaque action**, pas seulement par le masquage des menus (`src/lib/access.ts`, `src/store/store.tsx`).
- **Fiche véhicule** en 9 onglets selon le profil : vue d’ensemble, informations administratives, propriété et affectations, déplacements, inspections et incidents, maintenance et réparations, dépenses et factures autorisées, documents, journal. Le bénéficiaire ne voit ni la valeur d’acquisition ni les factures internes du propriétaire ; le garage ne voit que ses dossiers.
- **Affectations** : proposition, acceptation ou refus motivé, état des lieux de remise, responsable local, chauffeurs autorisés, demande de restitution, état des lieux de retour, clôture sans effacer l’historique. Contrôles : chevauchement de dates, véhicule immobilisé, en maintenance ou en mission.
- **Chauffeur** : inspection en six points (pneus, feux, freins, carrosserie, équipements, niveaux) ; un défaut critique immobilise le véhicule, crée un incident et bloque le départ. Règles : kilométrage de retour ≥ départ, pas de départ d’un véhicule immobilisé ou en maintenance, pas deux missions simultanées, seulement les véhicules autorisés, corrections motivées et tracées.
- **Réparations** : circuit en 10 étapes, devis détaillé, approbation par le propriétaire ou par le bénéficiaire dans sa délégation, **jamais par le garage**, demande de modification ou refus motivés, attente de pièces, difficulté signalée, facture avec justificatif, **dépassement chiffré bloquant la clôture** jusqu’à validation complémentaire ou contestation, réception par la partie désignée dans l’affectation.
- **QR code** : vrai QR code généré sur la fiche, ne portant qu’un jeton opaque ; régénération avec révocation de l’ancien ; recherche équivalente par immatriculation, code ou identifiant ; refus d’accès pour un véhicule non confié.
- **Maintenance préventive** : échéances par date et kilométrage, statuts à venir / proche / en retard / réalisé, rappels sur les tableaux de bord ; un entretien réalisé met à jour l’historique et ne calcule la prochaine échéance que si le véhicule a un plan d’entretien.
- **Journal d’activité** en ajout seul : action, utilisateur, rôle actif, date et heure, véhicule ou dossier, ancienne et nouvelle valeur, motif. Aucune entrée n’est modifiable depuis l’interface.
- **Import CSV** avec modèle, contrôle ligne par ligne (doublons, champs obligatoires, formats) et prévisualisation avant import. **Exports CSV** (séparateur « ; », compatible Excel) : parc, fiche, réparations, dépenses par véhicule, journal, rapports. **Impression ou PDF** de la fiche et des rapports par la boîte d’impression du navigateur.
- **Administration** : organisations, comptes et rôles, validation et autorisations des garages (un garage non validé ou non autorisé ne reçoit aucun dossier), accès exceptionnel en lecture seule, motivé et tracé.

### Simulé

- **Connexion** : choix d’un profil, sans mot de passe ni authentification.
- **Scan du QR code** : la caméra n’est pas utilisée ; un clic sur l’étiquette simule le scan.
- **Photos** de panne, d’anomalie et de facture : réduites et conservées dans le navigateur uniquement, jamais envoyées.
- **Documents** : seules leurs métadonnées (dates, statut) sont suivies, aucun fichier n’est stocké.
- **Notifications** : affichées dans l’application, sans e-mail ni SMS.
- **Photos des véhicules** : photos réelles de modèles équivalents (Wikimedia Commons, licences libres, crédits dans Administration → Paramètres de démonstration).

### Nécessite un backend pour la production

- Authentification réelle des comptes et gestion des sessions.
- Base de données centrale partagée par toutes les organisations (aujourd’hui, chaque navigateur a sa propre copie des données).
- Application des autorisations **côté serveur** (les règles de `src/lib/access.ts` sont à reproduire sur l’API).
- Journal d’activité stocké et protégé côté serveur, sauvegardes et archivage.
- Stockage des photos, factures et documents ; envoi de notifications.
- QR codes résolus par le serveur (jeton opaque, révocable, inutilisable sans authentification).
- Synchronisation hors ligne pour les zones à connectivité instable (non simulée dans la démonstration).

### Limites restantes

- Les données vivent dans le stockage d’un seul navigateur ; deux personnes sur deux ordinateurs ne voient pas les mêmes manipulations.
- Les dates des données initiales sont calculées par rapport au jour du premier chargement ou de la réinitialisation.
- L’import accepte le CSV ; un fichier Excel doit d’abord être enregistré au format CSV.
- Le PDF passe par l’impression du navigateur ; il n’y a pas de génération de PDF dédiée.
- Volontairement laissés pour plus tard : GPS et télématique, maintenance prédictive, paiements, achats complexes, stocks multi-entrepôts, application native, gestion complète des engins et groupes électrogènes.

## Structure du code

| Dossier | Contenu |
| --- | --- |
| `src/data/` | Types et générateur déterministe des données fictives partagées (`demoData.ts`) |
| `src/lib/access.ts` | Règles d’accès : menus, périmètres, droits sur un véhicule, approbation et réception |
| `src/store/store.tsx` | Moteur de démonstration : actions contrôlées, journal, persistance `localStorage` |
| `src/lib/` | Sélecteurs (alertes, statuts, échéances), formatage FCFA et dates, export CSV, photos |
| `src/components/` | Mise en page par profil, formulaires, tableaux, QR code, circuit d’affectation |
| `src/pages/` | Pages métier ; `src/pages/espaces/` : chauffeur, garage, administration |

Stack : React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Recharts, Lucide, qrcode.
