# FLEETWISE — démonstration V3

Maquette interactive de gestion du parc automobile public et parapublic, pensée pour le Burkina Faso : véhicules appartenant à une organisation, mis à disposition d’une autre, conduits par des chauffeurs autorisés et réparés par des garages agréés. Interface 100 % en français, montants en FCFA, dates au format JJ/MM/AAAA, fuseau Africa/Ouagadougou.

> **Démonstration — données fictives.** Aucun backend, aucune authentification réelle, aucun envoi externe. Les organisations, personnes, immatriculations (`DM-xxxx-BF`), codes d’inventaire (`DEMO-…`) et montants sont inventés. « FLEETWISE » est un nom de travail.

Le cahier des charges initial est dans [`docs/SPEC.md`](docs/SPEC.md) ; la V2 suit l’audit « Démo V2 » (priorité au véhicule automobile, six profils, circuits d’affectation et de réparation). La V3 corrige les failles de circuit relevées par l’audit critique de la V2 (voir « Ce qui a changé en V3 »).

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

**Mise en ligne sur Netlify** : `livraison/fleetwise-netlify.zip` contient le site prêt à publier (contenu de `dist/` après `npm run build`, avec le fichier `_redirects` qui renvoie toutes les adresses vers l’application). Sur app.netlify.com, ouvrez **Sites → Deploy manually** et déposez le fichier zip. Pour le régénérer : `npm run build && (cd dist && zip -qr ../livraison/fleetwise-netlify.zip .)`.

La page d’entrée propose les six profils et le parcours conseillé ; **Lancer le parcours guidé** affiche dans chaque écran l’étape en cours et change de profil en un clic. **Réinitialiser les données** (page d’entrée ou Administration → Paramètres de démonstration) remet la démonstration à zéro avant une présentation.

## Les six profils

Les six profils partagent un seul jeu de données ; chacun a son tableau de bord, son menu et ses droits. Une action faite dans un espace apparaît immédiatement dans les autres.

| Profil | Personne fictive | Ce qu’il fait |
| --- | --- | --- |
| **A — Gestionnaire central** | Aminata Kaboré, DCPA | Pilotage global : parc de toutes les organisations, affectations en attente, entretiens en retard, devis en attente, écarts facture/devis, incidents graves, immobilisations longues, dépenses, rapports, journal |
| **B — Organisation propriétaire** | Issouf Ouédraogo, Ministère des Infrastructures (aussi chauffeur) | Enregistre ses véhicules (code d’inventaire saisi tel quel), QR code, propose des affectations, approuve les devis et les suppléments au-delà de la délégation, immobilisation, sortie du parc, import CSV |
| **C — Organisation bénéficiaire** | Mariam Sawadogo, DRE du Centre-Nord (aussi propriétaire de son petit parc) ; second responsable : Rasmané Tapsoba, chef du parc | Accepte ou refuse les affectations (motif obligatoire), états des lieux de remise et de restitution, responsable local, chauffeurs autorisés, pannes, garage, approbation dans sa délégation. La réception des travaux revient à une autre personne que celle qui a autorisé la dépense |
| **D — Chauffeur** | Boukary Compaoré, DRE-CN | Interface mobile : son véhicule, inspection avant départ, début et fin de déplacement, déclaration de panne avec photo, historique |
| **E — Garage** | Salif Kiemtoré, Garage Wendpanga | Tableau de bord par étape, recherche par QR (scan simulé), réception, diagnostic, devis détaillé, travaux, pièces, demande de supplément avant travaux, facture |
| **F — Administrateur plateforme** | Judith Somé | Organisations, comptes et rôles, garages et validation, matrice des droits, accès exceptionnel motivé et tracé, paramètres de démonstration |

Un compte multi-rôles change de contexte depuis le menu du profil (en haut à droite) ; les droits ne se cumulent pas, seul le rôle actif s’applique, et le rôle et l’organisation actifs restent affichés.

## Parcours de démonstration (15 étapes)

Le véhicule du scénario est **VEH-0001** (Hilux du Ministère des Infrastructures, sans affectation). Le parcours guidé le déroule écran par écran et détecte chaque étape réalisée.

1. **A** ouvre la fiche VEH-0001.
2. **B** propose une affectation à la DRE-CN (délégation de devis 250 000 FCFA, réparations payées et réceptionnées par le bénéficiaire).
3. **C** (Mariam), depuis « À traiter », accepte puis fait l’état des lieux de remise (six points obligatoires, raccourci « Tout est conforme ») en désignant Rasmané Tapsoba responsable local.
4. **C** désigne Boukary Compaoré chauffeur autorisé ; un chauffeur au permis expiré ne peut pas l’être.
5. **D** choisit VEH-0001, contrôle les six points et démarre le déplacement.
6. **D** termine le déplacement ; un kilométrage de retour inférieur au départ est refusé.
7. **D** déclare une panne modérée : tout nouveau départ est aussitôt bloqué, avec la raison affichée.
8. **C** confie le dossier au Garage Wendpanga depuis « À traiter ».
9. **E** réceptionne, diagnostique et soumet un devis détaillé de 160 000 FCFA ; aucun bouton d’approbation ne lui est proposé.
10. **C** approuve le devis après un récapitulatif (montant, délégation, organisation qui paiera).
11. **E** démarre les travaux, découvre un étrier grippé et **demande un supplément de 100 000 FCFA avant de le remplacer** ; la fin des travaux est bloquée tant que le supplément attend.
12. **B** autorise le supplément : le nouveau total (260 000 FCFA) dépasse la délégation de la DRE-CN.
13. **E** facture : 270 000 FCFA est refusé (au-delà du total autorisé), 260 000 FCFA est accepté.
14. **C** (Mariam) ne peut pas réceptionner, puisqu’elle a approuvé la dépense ; **Rasmané Tapsoba** atteste le service fait. Le dossier est clôturé, la dépense est imputée à la DRE-CN et le véhicule est remis en service.
15. **A** retrouve sur la fiche tout l’historique : affectation, déplacement, inspection, panne, devis, supplément, facture, coûts et journal.

## Ce qui a changé en V3

**Règles de circuit corrigées.** Le moteur les vérifie toutes avant chaque action (`src/lib/workflow.ts`, `src/store/store.tsx`).

- **Départ** : refusé si une panne signalée n’est pas encore prise en charge, si l’assurance ou la visite technique est expirée ou manquante, ou si le permis du chauffeur est expiré. Le chauffeur voit la liste des raisons.
- **Blocage de sécurité persistant** : un défaut critique ou un incident grave interdit la circulation, même pendant une mission. La fin du déplacement ne l’efface plus : le véhicule passe « immobilisé ».
- **Remise en service documentée** : elle exige une résolution écrite, un contrôle en six points sans défaut critique et la clôture explicite des incidents graves. Elle n’est plus jamais un effet de bord. La réception de la réparation de l’incident en cause vaut aussi remise en service.
- **Supplément avant travaux** : le garage demande l’accord (montant, constat) avant de réaliser des travaux non prévus. L’autorisation suit la délégation, calculée sur le nouveau total. Une facture supérieure au total autorisé est refusée.
- **Séparation des tâches** : la personne qui a autorisé la dépense (devis ou supplément) ne peut pas attester le service fait. Les autres personnes habilitées sont nommées.
- **Imputation** : l’affectation précise qui paie les réparations. La dépense est imputée à cette organisation et garde l’approbateur et le réceptionnaire.
- **Accès garage** limité aux dossiers en cours : après clôture, refus ou annulation, la fiche du véhicule n’est plus accessible, ni par QR ni par adresse directe.
- **Affectation** :
  - pas de remise avant la date de début ;
  - responsable local choisi explicitement ;
  - retrait des chauffeurs du propriétaire tracé ;
  - restitution impossible avec une réparation ouverte ;
  - état des lieux de retour comparé point par point à celui de la remise.
- **Entretien préventif** : il ne contourne plus le circuit. Il faut indiquer le garage autorisé et la référence de facture, et la dépense attend une validation.
- **Incidents** : clôture avec une résolution écrite. Un incident qui immobilise le véhicule ne se clôt que par la remise en service.

**Facilité d’utilisation**

- Boîte **« À traiter »** par profil : tâches nominatives qui ouvrent le dossier sur l’action attendue, avec la date d’entrée dans l’étape, le délai attendu et un signalement « en retard ». Pour la centrale, la page devient « Dossiers en retard » : elle supervise, sans décider à la place des organisations.
- Encadré **« Prochaine action »** sur chaque dossier de réparation (qui doit agir, quoi, depuis quand) et sur la fiche véhicule.
- **Parcours guidé** persistant, avec bascule de profil en un clic.
- Récapitulatif avant les engagements de dépense (approbation, supplément, réception). Les fenêtres de confirmation restent ouvertes si l’action échoue.
- Montants FCFA saisis avec séparateur de milliers, erreurs affichées au champ, protection contre le double clic.
- Mobile : l’onglet actif reste visible ; la frise de réparation est remplacée par « Étape n sur 10 » et une barre de progression.
- Recherche étendue aux affectations et aux incidents, tolérante aux espaces, tirets et accents, limitée au périmètre du profil.
- Accessibilité :
  - le focus clavier reste dans les fenêtres et revient à son point de départ ;
  - onglets et choix d’inspection annoncés aux lecteurs d’écran ;
  - retards indiqués en texte, pas seulement en couleur.
- Tableau de bord de la centrale ramené de 12 à 8 indicateurs, chacun menant à une liste.

**Vérification.** Une boucle de tests automatisés rejoue les règles et le parcours :

- 79 contrôles d’acceptation sur le moteur :
  - les 20 scénarios de l’audit ;
  - les cas P0 : panne puis départ, incident grave en mission, papiers expirés, remise en service, accès garage après clôture ;
  - les invariants entre véhicule, incident, réparation et affectation.
- Le parcours complet par l’interface, sur ordinateur (1366 px) et sur mobile (390 px).
- L’accès aux pages de chaque profil, sans erreur de console ni défilement horizontal.

En développement uniquement, le moteur est exposé sous `window.__fleetwise` pour ces tests. Il ne l’est pas dans la livraison.

## Compte rendu

### Réellement fonctionnel dans la démonstration

Toutes ces fonctions modifient les données, se propagent aux autres profils et sont conservées après rechargement (stockage du navigateur).

- **Profils et droits** : six espaces distincts, menus et tableaux de bord propres, page d’accès refusé, changement de contexte des comptes multi-rôles. Les droits sont **vérifiés par le moteur avant chaque action**, pas seulement par le masquage des menus (`src/lib/access.ts`, `src/store/store.tsx`).
- **Fiche véhicule** en 9 onglets selon le profil : vue d’ensemble, informations administratives, propriété et affectations, déplacements, inspections et incidents, maintenance et réparations, dépenses et factures autorisées, documents, journal. Le bénéficiaire ne voit ni la valeur d’acquisition ni les factures internes du propriétaire ; le garage ne voit que ses dossiers.
- **Affectations** : proposition, acceptation ou refus motivé, état des lieux de remise, responsable local, chauffeurs autorisés, demande de restitution, état des lieux de retour, clôture sans effacer l’historique. Contrôles : chevauchement de dates, véhicule immobilisé, en maintenance ou en mission.
- **Chauffeur** : inspection en six points obligatoires (pneus, feux, freins, carrosserie, équipements, niveaux) ; un défaut critique interdit la circulation, crée un incident et bloque le départ. Règles : kilométrage de retour ≥ départ ; pas de départ d’un véhicule immobilisé, au garage, avec une panne non prise en charge, des papiers expirés ou un permis expiré ; pas deux missions simultanées ; seulement les véhicules autorisés ; corrections motivées et tracées.
- **Réparations** : circuit en 10 étapes, devis détaillé, approbation par le propriétaire ou par le bénéficiaire dans sa délégation, **jamais par le garage**, demande de modification ou refus motivés, attente de pièces, **supplément demandé et autorisé avant les travaux supplémentaires**, facture plafonnée au total autorisé, contestation, réception par une autre personne que l’approbateur, imputation à l’organisation prévue par l’affectation.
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
- **Notifications** : affichées dans l’application, sans e-mail ni SMS. Les tâches « À traiter » sont calculées à partir des données, pas envoyées.
- **Délais attendus** (3 jours pour une décision sur devis, 2 pour un supplément, etc.) : valeurs de démonstration, non paramétrables dans l’interface.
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
- Pas encore couverts (identifiés par l’audit) : demande de véhicule et ordre de mission approuvé avant le départ, bons et cartes carburant saisis par le chauffeur, mise en concurrence de plusieurs devis et grille de prix de référence, engagement budgétaire et liquidation, contresignature de l’état des lieux par le propriétaire, sinistres et assurance, commission de réforme, intérim et délégation d’absence, notifications SMS ou WhatsApp, matrice des droits paramétrable.
- Volontairement laissés pour plus tard : GPS et télématique, maintenance prédictive, paiements, achats complexes, stocks multi-entrepôts, application native, gestion complète des engins et groupes électrogènes.

## Structure du code

| Dossier | Contenu |
| --- | --- |
| `src/data/` | Types et générateur déterministe des données fictives partagées (`demoData.ts`) |
| `src/lib/access.ts` | Règles d’accès : menus, périmètres, droits sur un véhicule, approbation et réception |
| `src/lib/workflow.ts` | Règles de circuit : conditions de départ, prochaine étape et responsable, délais attendus, boîte « À traiter », imputation, séparation des tâches |
| `src/lib/scenario.ts` | Parcours guidé en 15 étapes et détection des étapes réalisées |
| `src/store/store.tsx` | Moteur de démonstration : actions contrôlées, journal, persistance `localStorage` |
| `src/lib/` | Sélecteurs (alertes, statuts, échéances), formatage FCFA et dates, export CSV, photos |
| `src/components/` | Mise en page par profil, formulaires, tableaux, QR code, circuit d’affectation |
| `src/pages/` | Pages métier ; `src/pages/espaces/` : chauffeur, garage, administration |

Stack : React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Recharts, Lucide, qrcode.
