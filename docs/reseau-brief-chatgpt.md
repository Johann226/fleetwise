# Projet : Cartographie et gestion de mon réseau relationnel

## 1. Contexte (à coller dans ChatGPT)

Je veux construire un outil simple, utile et fonctionnel pour gérer et développer mon réseau de contacts professionnels (avocats, juges, entrepreneurs, décideurs, etc.), notamment en Afrique de l'Ouest (Burkina Faso et pays voisins).

Ce que je veux :
1. **Répertoire structuré** : chaque contact avec son métier, son pays, son organisation et son utilité pour moi.
2. **Arbre / cartographie d'influence** : par métier et par pays, qui a le meilleur carnet d'adresses. Pas seulement les "grands" : aussi les "petits" contacts bien placés, qui ouvrent des portes.
3. **Détection des trous** : quels métiers ou pays me manquent, et quels contacts chercher en priorité.
4. **Valeur / "ROI" de chaque relation** : ce que chaque contact m'apporte ou peut m'apporter, et ce que je lui apporte.
5. **Automatisation légère** : par exemple un mail d'anniversaire rédigé automatiquement (brouillon que je valide), rappels de relance. Certaines choses doivent rester humaines (appels, rencontres).
6. **Enrichissement par Internet** : retrouver des informations publiques pour compléter les fiches, avec vérification (risque d'erreurs).

Contraintes : rester simple, pas de usine à gaz, données personnelles protégées, rien ne part sans ma validation.

## 2. Valeur stratégique

- Un réseau est un actif : le rendre visible permet de décider où investir son temps.
- Savoir qui connaît qui (contacts de second niveau) multiplie la portée du réseau sans multiplier les efforts.
- Repérer les trous évite de chercher un contact quand on en a besoin en urgence.
- La régularité (anniversaires, relances) entretient la confiance à faible coût.
- Mesurer la valeur des relations évite de négliger les plus utiles.

## 3. Plan de réalisation

**Phase 0 : Cadrage (1 à 2 h)**
Définir les champs d'une fiche, les catégories de métiers, les niveaux d'influence (1 à 5), les pays cibles.

**Phase 1 : Base de données (MVP, 1 jour)**
Un tableur (Google Sheets) avec : nom, pays, ville, métier, organisation, niveau d'influence, "connaît / peut présenter", utilité, dernière interaction, prochaine action, anniversaire, source, fiabilité de l'info.

**Phase 2 : Vues utiles (1 à 2 jours)**
- Arbre par métier et par pays.
- Vue "trous du réseau" (métiers/pays sous-représentés).
- Vue "à relancer" (sans contact depuis X mois, anniversaires proches).

**Phase 3 : Automatisation (2 à 3 jours)**
Brouillons de mails d'anniversaire dans Gmail, rappels dans Google Agenda. Validation humaine avant envoi.

**Phase 4 : Enrichissement web (optionnel)**
Recherche d'informations publiques à la demande, avec une colonne "source" et "à vérifier".

**Phase 5 : Application dédiée (si le tableur ne suffit plus)**
Petite application web avec graphe de relations.

## 4. Risques et garde-fous

- Données personnelles : consentement, stockage sécurisé, pas de partage.
- Informations web parfois fausses : toujours indiquer la source et vérifier.
- Automatisation : jamais d'envoi sans validation.
- Sur-complexité : rester sur le MVP tant qu'il n'est pas utilisé régulièrement.

## 5. Questions ouvertes

1. Où sont mes contacts aujourd'hui (Google Contacts, Excel, téléphone, LinkedIn) ?
2. Combien de contacts environ ? Quels pays et métiers prioritaires ?
3. Tableur d'abord ou application web directement ?
4. Quelles relations sont des "clients / partenaires" et lesquelles sont des "portes d'entrée" ?
5. Comment mesurer le "ROI" d'une relation (affaires, introductions, informations, soutien) ?

## 6. Prompt à coller dans ChatGPT pour brainstormer

```
Agis comme un expert en stratégie de réseau relationnel et en conception d'outils de CRM personnel. Je vais te donner le contexte de mon projet ci-dessus. Ne me donne pas tout d'un coup : brainstormons étape par étape.

1) Commence par reformuler mon projet en 5 lignes et me dire ce qui te paraît le plus important.
2) Propose une typologie de contacts (portes d'entrée, relais d'influence, experts, décideurs, alliés) adaptée à l'Afrique de l'Ouest, avec des critères simples pour noter l'influence et le carnet d'adresses.
3) Propose une méthode pour repérer les trous de mon réseau et prioriser qui rencontrer.
4) Propose une façon simple de mesurer le ROI d'une relation.
5) Liste les automatisations utiles (et celles à éviter) avec leur niveau de risque.
6) Pose-moi 5 questions maximum pour affiner, puis attends mes réponses avant de continuer.

Sois concret, simple, et critique : dis-moi ce qui est inutile ou trop compliqué.
```
