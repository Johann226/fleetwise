# FLEETWISE

Maquette commerciale interactive de gestion de flotte et d'équipements (Burkina Faso).

- Le cahier des charges complet est dans `docs/SPEC.md`. Lis-le en entier avant de coder et suis-le à la lettre.
- Le contexte du brainstorm (marché, concurrents Flottika et Geotr@ck, modules, adaptations locales) est dans `docs/contexte-brainstorm-chatgpt.txt`.
- Stack : React + TypeScript + Vite + Tailwind + shadcn/ui + Lucide + Recharts + React Router. Données fictives dans `src/data/demoData.ts`, persistées dans localStorage. Aucun backend.
- Interface 100 % en français, montants en FCFA, dates au format JJ/MM/AAAA, fuseau Africa/Ouagadougou.
- Dev server : `npm run dev`, port 5221.
- Commiter régulièrement, par étape du §25 du cahier des charges.
