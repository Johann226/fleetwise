# FLEETWISE — maquette commerciale

Application web de démonstration pour la gestion intégrée des flottes et des équipements (véhicules, engins de chantier, groupes électrogènes), pensée pour le Burkina Faso. Interface 100 % en français, montants en FCFA, dates au format JJ/MM/AAAA, fuseau Africa/Ouagadougou.

> **Démonstration — données fictives.** Aucun backend, aucune authentification, aucune donnée réelle, aucun envoi externe. « FLEETWISE » est un nom de travail, pas une marque déposée.

Le cahier des charges complet est dans [`docs/SPEC.md`](docs/SPEC.md).

## Installation et lancement

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5221
```

Autres commandes :

```bash
npm run build      # vérification TypeScript + build de production dans dist/
npm run preview    # sert le build de production
npm run lint       # oxlint
npm run build:livraison  # fichier unique livraison/fleetwise-demo.html (photos incluses)
npm run build:apercu     # variante pour l'aperçu hébergé (export CSV et impression masqués)
```

### Présenter sans installation

Le fichier **`livraison/fleetwise-demo.html`** contient toute l’application (code, données et photos). Il s’ouvre d’un double-clic dans Chrome, Edge, Firefox ou Safari, y compris hors connexion (la police Inter est alors remplacée par la police système). L’export CSV et l’impression y fonctionnent. Les manipulations sont conservées dans le navigateur ; **Paramètres de démo → Réinitialiser** remet les données à zéro avant une présentation.

## Stack

React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Recharts, Lucide. Composants d’interface maison (`src/components/ui.tsx`, équivalent shadcn/ui), sans bibliothèque de tableaux ni de formulaires.

| Dossier | Contenu |
| --- | --- |
| `src/data/` | Types et générateur déterministe des jeux de données (`demoData.ts`, trois profils) |
| `src/store/store.tsx` | Moteur de démonstration : toutes les opérations, persistance `localStorage` |
| `src/lib/` | Sélecteurs (alertes, points d’attention, séries), formatage FCFA et dates, export CSV |
| `src/components/` | Mise en page, tableaux, formulaires partagés, graphiques, notifications |
| `src/pages/` | Les 14 pages du menu, plus les fiches actif et ordre de réparation |

## Scénarios de démonstration

À la première ouverture, un écran d’accueil propose de choisir le scénario (il reste accessible depuis **Paramètres de démo → Afficher l’écran d’accueil**). Les trois scénarios sont fictifs ; ils ne signifient pas que les organisations citées ont adopté ou approuvé le produit.

| Scénario | Parc | Ce qu’il met en avant |
| --- | --- | --- |
| **A — Parc automobile de l’État** | 120 véhicules (Land Cruiser 300 et Prado, Hilux, Land Cruiser 79, Corolla, Fortuner, Hiace, Coaster, L200, Patrol, Duster, H-1, motos Yamaha AG 200 et Honda), 12 groupes électrogènes | Affectation par ministère, antennes régionales, contrôle documentaire, **véhicules immobilisés depuis plus de 6 mois dans des garages privés, à examiner pour réforme** |
| **B — Faso Bâtiments & Infrastructures** | 86 véhicules, 24 équipements | Scénario du cahier des charges : coûts, disponibilité, chantiers |
| **C — Faso Mêbo** | 72 véhicules (pick-up, camions-bennes Howo et Kerax, citernes, camions-grues, porte-chars, camions ateliers, toupies, répandeuses), 100 engins (bulldozers, niveleuses, pelles, chargeuses, tractopelles, compacteurs, rouleaux tandem et pneumatiques, finisseurs, balayeuses, compresseurs, groupes, tours d’éclairage) | Engins répartis par **brigade régionale** (Nakambé, Djôrô, Nando, Tannounyan), heures moteur, carburant des chantiers, disponibilité des engins |

La composition du scénario C s’inspire des types d’engins cités dans la presse lors des remises de matériel à l’agence (2025-2026) ; les quantités, marques, identifiants et montants sont fictifs.

## Photos

Chaque modèle est illustré par une photo réelle d’un modèle équivalent, détourée et posée sur fond blanc. Les photos proviennent de Wikimedia Commons sous licences libres (CC BY, CC BY-SA, CC0 ou domaine public) ; les plaques d’immatriculation visibles ont été floutées. Les auteurs et licences sont listés dans **Paramètres de démo → Crédits photographiques** et dans `src/assets/vehicles/credits.json`. Les photos dérivées sont diffusées sous la même licence que l’original.

## Parcours de démonstration conseillé (5 minutes)

1. **Tableau de bord** : KPI, « Actions à traiter », activité récente, graphiques, sélecteur de période.
2. **Parc automobile** : filtres, tri, recherche, export CSV. Ouvrir **VEH-0001**.
3. **Fiche véhicule** : coûts cumulés, maintenance, onglets d’historique (dépenses, réparations, carburant, affectations, missions, incidents, documents).
4. **Ajouter une dépense** depuis la fiche : elle apparaît aussitôt dans l’historique, les KPI et les rapports.
5. **Déclarer une panne** : un ordre de réparation est créé et le véhicule passe « En maintenance ».
6. Sur l’ordre : **prise en charge pour diagnostic**, puis **saisie du devis** du garage (pièces et main-d’œuvre).
7. **Approuver le devis**, ou le refuser, ou demander une modification (chaque décision est historisée).
8. **Démarrer la réparation** (les pièces sortent du stock), **enregistrer les travaux** avec la facture. Si la facture dépasse le montant approuvé, un avertissement apparaît et une validation complémentaire est exigée avant la clôture.
9. **Valider la réception** (le véhicule redevient disponible), puis **clôturer** : la facture est ajoutée aux dépenses.
10. Retour au **tableau de bord**, mis à jour.
11. **Rapports et analyses** : 12 rapports et points d’attention.
12. **Équipements** : fiche d’un groupe électrogène (kVA, heures moteur, site) ou d’un engin (heures, chantier, coût d’exploitation).

Les données initiales préparent aussi d’autres scénarios : 2 devis en attente de validation (OR-…-041 et 042), 2 factures supérieures au devis (OR-…-035 et 036), un véhicule immobilisé depuis plus de 7 jours, des révisions en retard, des assurances proches de l’échéance, un groupe électrogène à réviser et des réparations répétées sur VEH-0012.

## Fonctions opérationnelles

Toutes ces fonctions modifient réellement les données de la démonstration, se propagent à tous les écrans et sont conservées après rechargement de la page (`localStorage`).

- **Navigation** : 14 pages, fiches détaillées, liens croisés entre écrans, recherche globale (actifs, immatriculations, ordres, conducteurs), notifications d’alertes, menu mobile.
- **Parc et équipements** : filtres (statut, catégorie, marque, site, responsable) synchronisés avec l’URL, tri, pagination, affichage en cartes sur mobile, ajout et modification d’un actif, relevé kilométrique ou horaire avec contrôle de cohérence, affectation.
- **Fiche actif** : champs adaptés au type (véhicule, groupe électrogène, engin), coûts cumulés, coût au km ou à l’heure, consommation, échéances, historiques complets.
- **Ordres de réparation** : workflow complet (Brouillon → Soumis → Diagnostic → Devis reçu → Validation → Approuvé → En cours → Réception → Terminé → Clôturé, plus Refusé), attribution à un garage, devis avec pièces, approbation, refus et demande de modification motivés, contrôle estimé / devis / approuvé / facturé avec écart en FCFA et en %, validation complémentaire des écarts, historique horodaté.
- **Stocks** : la sortie des pièces au démarrage d’une réparation décrémente le stock (refus si le stock est insuffisant), entrées et sorties manuelles, alertes de seuil.
- **Dépenses** : ajout avec calcul automatique du carburant (litres × prix), filtres (période, actif, catégorie, statut), validation ou rejet, KPI recalculés.
- **Carburant** : consommation par actif (L/100 km ou L/h), coût moyen au km, signal de consommation atypique (signal statistique, jamais présenté comme une détection de fraude).
- **Maintenance** : échéances par date, kilométrage ou heures moteur, calendrier sur 8 semaines, « marquer réalisé » (dépense créée et échéance suivante planifiée), planification manuelle, règles de déclenchement aux intervalles modifiables.
- **Missions** : demande, approbation avec affectation du véhicule, refus, départ (véhicule « En mission »), retour avec kilométrage (véhicule disponible, compteur mis à jour), clôture, refus des chevauchements de réservation, planning sur 14 jours.
- **Conducteurs et affectations** : fiches, quatre modes d’affectation (personne, service, pool, chantier) ; l’affectation précédente est clôturée automatiquement.
- **Garages** : statistiques calculées (interventions, montants, délais mesurés, écarts), attribution d’ordres, saisie de devis, agrément, notation.
- **Documents** : statuts calculés (valide, expire bientôt, expiré, manquant), vue des échéances, renouvellement, ajout.
- **Incidents** : déclaration (un incident grave ou une immobilisation passe l’actif en « Immobilisé »), changement de statut, historique, création d’un ordre de réparation lié.
- **Rapports** : 12 rapports calculés en direct avec filtres de période et de catégorie d’actif, graphiques et tableaux triables.
- **Export CSV** réel (fichier généré dans le navigateur, séparateur « ; » compatible Excel) sur toutes les listes et tous les rapports.
- **Impression / PDF** de la fiche actif via la boîte d’impression du navigateur (mise en page d’impression dédiée).
- **Paramètres** : trois profils de démonstration avec leurs propres données, nom et type d’organisation, logo depuis un fichier local, réinitialisation.
- **Notifications** de succès et d’erreur pour chaque action ; formulaires validés avec messages d’erreur explicites.

## Fonctions simulées

Ces fonctions sont présentées comme des simulations dans l’interface :

- **Photos de panne et justificatifs** : cases à cocher et vignettes illustratives ; aucun fichier n’est téléversé ni stocké (sauf le logo, conservé localement dans le navigateur).
- **Demandes de devis et messages aux garages** : enregistrés dans l’historique de la démonstration, sans aucun envoi réel (ni e-mail, ni SMS).
- **Déclaration à l’assureur** : simple entrée d’historique.
- **Utilisateur connecté** : profil fictif « Responsable du parc », sans authentification ni gestion des droits.
- **Points d’attention (« Insights »)** : calculés par des règles simples (moyennes, seuils, comparaisons de dates), jamais présentés comme de l’intelligence artificielle.
- **Photos des véhicules** : photos réelles de modèles équivalents (pas les véhicules de l’organisation).

## Absent ou limité

- Pas de backend, de base de données, d’API, de GPS ou de télématique, de paiement ni d’import de fichiers comptables.
- Pas de multi-utilisateur ni de circuit de validation par rôle : toutes les décisions sont prises par l’utilisateur de démonstration.
- Les données vivent dans le `localStorage` d’un seul navigateur ; vider le stockage ou changer de profil recharge les données initiales.
- Les montants annuels suivent les ordres de grandeur du cahier des charges (≈ 18,7 M FCFA de carburant pour 110 actifs dans le profil B). Les distances annuelles déduites des pleins sont donc modestes : c’est voulu, pour garder des consommations et des coûts au km réalistes.
- Les dates des données initiales sont calculées par rapport au jour de leur génération (premier chargement, changement de profil ou réinitialisation). Avant un rendez-vous, une réinitialisation remet la démonstration « à jour ».
- Le seul export de fichier est le CSV ; aucun PDF n’est généré par l’application (l’impression passe par le navigateur).
