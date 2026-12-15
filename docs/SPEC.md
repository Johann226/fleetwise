# FLEETWISE — Cahier des charges de la maquette commerciale

Maquette commerciale interactive de gestion de flotte et d'équipements, Burkina Faso.
Rédigé par Johann Comboigo le 17/10/2026. Le contexte du brainstorm se trouve dans `contexte-brainstorm-chatgpt.txt`.

## 1. Rôle

Agir en développeur full-stack senior, product designer SaaS B2B et expert UX/UI des logiciels de gestion de flotte, de maintenance et de suivi d'actifs.

Livrer une application web de démonstration complète, moderne et navigable, à présenter à des ministères, des établissements publics, des entreprises privées, des ONG et des transporteurs. Elle doit donner l'impression d'un vrai logiciel opérationnel, sans backend complexe. Ce n'est pas un prototype statique : on doit pouvoir naviguer, ouvrir des fiches, filtrer, voir des graphiques, chercher et simuler des opérations.

Créer réellement les fichiers, installer les dépendances, lancer l'application et corriger les erreurs.

## 2. Vision du produit

Plateforme SaaS de gestion intégrée des flottes et des équipements professionnels, pensée pour les réalités du Burkina Faso. Elle couvre tout le cycle de vie d'un actif : acquisition et identification, affectation (personne, service, site, projet), utilisation et réservation, kilométrage et heures moteur, carburant et dépenses, maintenance préventive, réparations et ordres de travail, garages et prestataires, factures et justificatifs, documents et échéances, disponibilité et immobilisation, engins de chantier et groupes électrogènes, analyses des coûts et rapports.

Positionnement : « Une seule plateforme pour connaître vos actifs, maîtriser leurs coûts, suivre leur maintenance et améliorer leur disponibilité. »

- Nom de travail : **FLEETWISE**. Il doit être facile à changer et ne doit pas être présenté comme une marque déposée.
- Devise : FCFA, avec séparateurs de milliers et le suffixe « FCFA ».
- Langue : français. Fuseau horaire : Africa/Ouagadougou. Dates au format JJ/MM/AAAA.

## 3. Objectif de la démo

En moins de 5 minutes, le prospect doit comprendre : (1) combien d'actifs il possède ; (2) lesquels sont disponibles, affectés, immobilisés ou en maintenance ; (3) ce que coûtent les réparations et le carburant ; (4) quels véhicules demandent une intervention ; (5) comment une réparation est déclarée, validée et clôturée ; (6) comment interviennent les garages ; (7) comment les dépenses sont contrôlées ; (8) que les groupes électrogènes et les engins se gèrent dans la même plateforme ; (9) comment les indicateurs et les alertes aident à décider.

Toutes les données sont fictives et cohérentes d'un écran à l'autre. La mention discrète « Démonstration — données fictives » est toujours visible.

## 4. Technologies et contraintes

React, TypeScript, Vite, Tailwind CSS, shadcn/ui (ou équivalent), Lucide React, Recharts, React Router. Ajouter une bibliothèque de tableaux ou de formulaires seulement si elle apporte une vraie valeur.

Interdits : authentification réelle, backend, base de données distante, API payante, GPS réel, paiement réel, données réelles, dépendance externe pour afficher les données principales. Les données fictives sont intégrées au projet et persistées dans localStorage. Le projet se lance avec `npm run dev`. L'architecture doit être propre et évolutive.

## 5. Direction artistique

SaaS B2B professionnel, crédible et sobre, qui ne ressemble ni à un template générique, ni à un site vitrine, ni à une app grand public.

- Couleur principale : bleu nuit ou bleu pétrole foncé. Secondaire : bleu moyen. Fond gris très clair. Cartes blanches avec bordures discrètes et ombres légères.
- Vert = validé ou favorable. Orange = avertissement ou échéance proche. Rouge = anomalie, panne critique ou immobilisation.
- Police Inter ou police système. Icônes Lucide. Rayons modérés, espacements cohérents, graphiques lisibles, tableaux aux colonnes alignées.
- Pas de dégradés excessifs, d'animations décoratives, de grosses illustrations ni de couleurs criardes.

Sur ordinateur : barre latérale fixe ; en-tête avec recherche, notifications, organisation active et profil fictif ; zone principale avec titre, description et actions ; cartes KPI ; graphiques et tableaux. Sur mobile : menu repliable. L'ensemble est responsive (ordinateur, tablette, téléphone).

## 6. Navigation (14 pages, toutes réelles, aucun lien mort)

1. Tableau de bord · 2. Parc automobile · 3. Équipements · 4. Conducteurs et affectations · 5. Réservations et missions · 6. Carburant et dépenses · 7. Maintenance · 8. Ordres de réparation · 9. Garages et prestataires · 10. Stocks et pièces détachées · 11. Documents et échéances · 12. Incidents et sinistres · 13. Rapports et analyses · 14. Paramètres de démonstration.

Les modules secondaires peuvent être plus simples, mais ils doivent contenir assez de données et d'interactions pour montrer leur intérêt commercial.

## 7. Tableau de bord (page la plus importante)

Organisation : « Faso Bâtiments & Infrastructures ». Sous-titre : « Vue d'ensemble de votre parc et de vos dépenses ».

- **KPI** : total véhicules (≈86), total équipements (≈24), actifs disponibles (≈68), en maintenance (≈8), immobilisés (≈4), dépenses du mois, maintenance cumulée sur l'année (≈12 450 000 FCFA), carburant cumulé sur l'année (≈18 700 000 FCFA). Ces chiffres sont illustratifs mais doivent rester cohérents avec les autres pages.
- **Graphiques (Recharts, avec libellés, infobulles et légendes)** : évolution mensuelle de la maintenance ; carburant contre maintenance ; actifs par statut ; dépenses par catégorie d'actif ; top 5 des actifs les plus coûteux.
- **« Actions à traiter », chaque ligne cliquable vers la page ou la fiche** : 4 révisions en retard, 2 devis en attente, 3 assurances bientôt échues, 1 véhicule immobilisé depuis plusieurs jours, 2 factures supérieures au devis, 1 groupe électrogène à réviser.
- **Activité récente** : vidange, réparation approuvée, affectation à un chantier, facture ajoutée, inspection, remise en service.
- **Sélecteur de période** : 7 j, 30 j, 90 j, année en cours.

## 8. Parc automobile

Tableau avec recherche, filtres (statut, catégorie, marque, site, responsable), tri par colonne, pagination, « Ajouter un véhicule », « Exporter », et affichage en cartes sur mobile.

Colonnes : ID interne, immatriculation, marque et modèle, catégorie, kilométrage, site ou service, responsable, statut, dernière intervention, prochaine échéance, coût annuel cumulé.

Au moins 15 véhicules : Hilux, Land Cruiser, Corolla, Hiace, L200, Patrol, Duster, H-1, camions, motos. Identifiants VEH-0001, VEH-0002… Les immatriculations doivent être visiblement fictives. Les statuts sont variés : disponible, affecté, en mission, en maintenance, immobilisé.

**Fiche véhicule** (page ou panneau latéral) : identité, photo illustrative, statut, immatriculation et ID, marque, modèle, année, carburant, kilométrage, site, conducteur, coût cumulé, dernière et prochaine maintenance, documents, et historiques des dépenses, réparations, affectations, carburant et incidents.

Actions, toutes fonctionnelles : modifier, relevé kilométrique, déclarer une panne, créer un ordre de réparation, ajouter une dépense, voir l'historique, fiche PDF (seulement si c'est simple à faire).

## 9. Équipements et engins

Groupes électrogènes, bulldozers, niveleuses, compacteurs, excavatrices, chargeuses, pompes, compresseurs.

Champs : ID, catégorie, marque et modèle, site, responsable, statut, heures moteur, dernière et prochaine maintenance, coût cumulé.

La fiche s'adapte au type d'actif : un groupe électrogène affiche ses kVA, son carburant, ses heures et son site ; un engin affiche ses heures, son chantier et ses coûts d'exploitation. Tous partagent une structure commune.

## 10. Conducteurs et affectations

Tableau : ID, nom fictif, fonction, service, téléphone fictif, statut, véhicule habituel, dernière mission. Fiche détaillée avec affectations et missions.

Modes d'affectation : personne, service partagé, pool, chantier temporaire. Le formulaire (véhicule, conducteur, service, site, date de début, date de fin facultative, motif) met à jour les données.

## 11. Réservations et missions

Missions à venir, en cours et terminées. Champs : ID, demandeur, actif, destination, motif, départ, retour prévu, statut de validation, conducteur ou opérateur, km de départ et de retour.

Actions : créer, approuver ou refuser, affecter un véhicule, simuler le départ, enregistrer le retour, clôturer. Calendrier simplifié si c'est faisable sans trop de complexité. Un véhicule ne peut pas être affecté à deux missions qui se chevauchent.

## 12. Carburant et dépenses

- **KPI** : dépenses du mois, cumul de l'année, carburant, maintenance, autres, nombre de transactions, montant en attente de validation.
- **Tableau** : référence, date, actif, catégorie, fournisseur, quantité, montant, statut de validation, justificatif.
- **Catégories** : carburant, réparation, entretien préventif, pneumatiques, batterie, assurance, visite technique, péages et déplacements, pièces détachées, autres.
- **Filtres** : période, actif, catégorie, statut.
- **Formulaire d'ajout** (actif, date, catégorie, fournisseur, montant, description, référence de facture, justificatif fictif, statut) : il met à jour les tableaux et les KPI.
- **Sous-module carburant** : litres, prix au litre, total, km ou heures, fournisseur, date, coût moyen au km. Alertes de consommation atypique, présentées sans jamais prétendre détecter une fraude.

## 13. Maintenance

Vue d'ensemble : entretiens à venir, entretiens en retard, interventions en cours et terminées, actifs immobilisés, coût mensuel.

Chaque opération : actif, type, date prévue, échéance en km ou en heures, responsable, statut, coût estimé. Calendrier ou liste d'échéances. On peut marquer une opération comme réalisée et planifier la suivante. Les déclencheurs (date, km, heures moteur) ont des intervalles fictifs configurables.

## 14. Ordres de réparation (workflow clé)

Statuts : Brouillon → Soumis → En attente de diagnostic → Devis reçu → En attente de validation → Approuvé → En cours de réparation → En attente de réception → Terminé → Clôturé, plus Refusé/Annulé.

Formulaire : numéro, actif, date, déclarant, description, urgence, photos illustratives, garage, devis, pièces, main-d'œuvre, délai estimé.

Boutons « Approuver le devis », « Refuser » et « Demander une modification » : chacun met à jour le statut et ajoute une entrée à l'historique. Après approbation, on peut démarrer la réparation, enregistrer les travaux puis clôturer.

Contrôle du coût : estimé, devis, approuvé, facturé, écart en FCFA et en %. Un avertissement apparaît si le facturé dépasse l'approuvé, avec une demande de validation complémentaire.

Au moins 6 ordres fictifs, dans des états différents.

## 15. Garages et prestataires

Prestataires fictifs : Garage Wendpanga, Auto Service du Faso, Garage Horizon, Centre Technique Ouaga, Pneus & Services, Atelier Mécanique Central.

Pour chacun : nom, localisation, téléphone fictif, spécialités, catégories prises en charge, statut de validation, nombre d'interventions, délai moyen, note, montant cumulé.

La fiche montre l'historique, les devis, les factures et les délais. Actions : demande de devis, attribution d'un ordre, saisie d'un devis, changement de statut, notation. Aucun envoi réel.

## 16. Stocks et pièces

Champs : référence, désignation, catégorie, compatibilité, quantité, seuil minimal, prix unitaire, fournisseur, dépôt. Pièces : filtres à huile et à air, batteries, pneus, plaquettes, huiles, courroies, bougies.

Alertes de stock faible et simulation d'entrées et de sorties. Une pièce affectée à une réparation décrémente le stock.

## 17. Documents et échéances

Types : carte grise, assurance, visite technique, garantie, facture d'achat, contrat, rapport de maintenance, facture de réparation.

Lignes : document, actif, date d'émission, date d'expiration, statut (valide, expire bientôt, expiré, manquant), action. Vue « Échéances à surveiller ».

## 18. Incidents et sinistres

Types : accidents, pannes majeures, dommages, crevaisons, immobilisations, incidents de chantier.

Champs : référence, actif, date, lieu fictif, description, gravité, statut, coût estimé, ordre de réparation lié. On peut créer un incident, changer son statut et consulter son historique.

## 19. Rapports et analyses

12 rapports : coût total par véhicule, dépenses par catégorie, par mois, par service ou site, maintenance par catégorie d'actif, consommation de carburant, véhicules immobilisés, préventif réalisé ou en retard, réparations répétées, comparaison des garages, coût/km, coût/heure moteur.

Filtres de période et de catégorie. Les données sont cohérentes avec le reste de l'app. Export CSV ou PDF uniquement s'il est simple et fiable : ne jamais simuler un téléchargement qui n'existe pas.

Panneau « Insights » calculé à partir des données fictives. Exemples : VEH-0008 au-dessus de la moyenne de sa catégorie ; deux réparations similaires sur VEH-0012 en moins de 60 jours ; hausse du carburant ; 3 actifs sous-utilisés. Ne jamais le présenter comme une IA réelle.

## 20. Paramètres de démonstration

Fonctions : nom de l'organisation, logo (générique ou fichier local), type d'organisation, contexte de démo, réinitialisation des données.

Trois profils de démonstration :

- **A — « Direction Générale des Services Techniques »** (public) : parc central, dépenses publiques, validations hiérarchiques, contrôle documentaire, traçabilité, reporting par direction et par site.
- **B — « Faso Bâtiments & Infrastructures »** (privé) : coûts, disponibilité, rentabilité, maintenance, conducteurs, chantiers.
- **C — « Faso Mêbo — Démonstration »** (chantier) : camions, véhicules de service, bulldozers, compacteurs, groupes électrogènes, affectations par site, heures moteur, maintenance, carburant.

Ce sont uniquement des scénarios : rien ne doit laisser entendre que ces organisations ont adopté ou approuvé le produit. Changer de profil adapte les données, le nom, les catégories et les KPI mis en avant.

## 21. Données et cohérence

Un fichier central `src/data/demoData.ts`, avec les mêmes entités et identifiants partout. Les changements se propagent :

- un véhicule immobilisé apparaît comme tel dans sa fiche et dans les tableaux ;
- une réparation approuvée est mise à jour partout ;
- une dépense ajoutée apparaît dans l'historique de l'actif et dans les rapports ;
- une pièce consommée décrémente le stock ;
- une mission terminée met à jour le statut du véhicule ;
- un changement de profil change le jeu de données.

Le jeu de données doit être assez riche pour que filtres et graphiques paraissent réalistes. Les données sont manipulées par des services ou des hooks et persistées dans localStorage, sans API distante.

## 22. Interactions qui doivent vraiment fonctionner

Navigation ; fiches ; recherche ; filtres ; tris ; ajout et modification ; changements de statut ; approbation et refus de devis ; création d'un ordre ; dépense ; relevé km ; création et clôture de mission ; stock ; historiques ; changement de profil ; réinitialisation ; persistance ; notifications (toasts) de succès et d'erreur.

Modales, tiroirs et formulaires soignés. Aucun bouton décoratif qui ferait croire qu'une action a réussi. Les actions simulées affichent un toast « enregistré dans la démonstration ».

## 23. Parcours de démo commerciale

L'app s'ouvre sur le tableau de bord. Parcours : (1) tableau de bord → (2) parc → (3) fiche véhicule → (4) dépenses et historique → (5) déclarer une panne → (6) créer un ordre de réparation → (7) devis du garage → (8) approuver → (9) passer en cours puis terminé → (10) retour au tableau de bord, mis à jour → (11) analyses financières → (12) équipements, engins et groupes électrogènes.

Les données initiales rendent ce parcours possible immédiatement.

## 24. Qualité

L'app démarre sans erreur et se navigue de bout en bout. Elle est responsive, avec des données cohérentes, aucun écran vide et des états vides quand les filtres ne donnent rien. Dates et montants ont des formats cohérents ; la persistance locale fonctionne ; pas de clé API, pas d'envoi externe, pas de données personnelles réelles ; composants réutilisables. Aucune fonction simulée n'est présentée comme une intégration active. Pas de dépendances inutiles, de duplication ni de composants géants.

## 25. Ordre de réalisation

1. Inspection · 2. Architecture (routes, types, modèle de données, composants communs) · 3. Système visuel (layout, barre latérale, en-tête, KPI, tableaux, formulaires, modales) · 4. Données fictives · 5. Tableau de bord · 6. Modules essentiels (parc, fiches, maintenance, ordres de réparation, dépenses, garages) · 7. Modules complémentaires (équipements, affectations, missions, stocks, documents, incidents, rapports) · 8. Interactions · 9. Tests (toutes les routes, parcours complet d'une réparation, cohérence, erreurs TS et runtime) · 10. Livraison : code, instructions, commande de lancement, liste des fonctions opérationnelles, liste des fonctions simulées ou absentes, limites.

Ne pas s'arrêter au tableau de bord. Si une fonction secondaire retarde la livraison, la simplifier plutôt que laisser une page vide. Priorité : le parcours principal et les interactions.

## Résultat attendu

FLEETWISE : application SaaS de démonstration moderne, professionnelle, responsive et navigable, avec des données fictives cohérentes. Elle montre comment une organisation au Burkina Faso peut gérer véhicules, dépenses, réparations, garages et équipements dans un seul outil.
