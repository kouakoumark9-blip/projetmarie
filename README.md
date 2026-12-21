# N'ZAHIA – Mairie de Téhini

> **Aperçu en ligne du template** (pages statiques, données fictives) : https://kouakoumark9-blip.github.io/projetmarie/

Application web de gestion municipale (Phase 1) : accueil des citoyens, demandes, courrier, dossiers,
circuit de validation, documents officiels PDF, rapports. **Aucun écran de connexion** : l'URL ouvre
directement le tableau de bord ; l'utilisateur choisit son **profil actif** dans l'en-tête.

**Stack** : Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · composants de style shadcn/ui · lucide-react ·
Supabase (PostgreSQL + Storage) · Recharts · jsPDF · qrcode · SheetJS · PWA.

---

## 1. Installation

Prérequis : Node.js ≥ 20, un projet Supabase.

```bash
npm install
cp .env.example .env.local      # puis renseigner les variables
```

### Base de données Supabase
1. Supabase → **SQL Editor** → coller et exécuter `supabase/schema.sql` (tables, index, triggers, RLS sans aucune
   politique publique, bucket privé `nzahia-files`).
2. Supabase → **Project Settings → API** : copier l'URL et la clé **service_role** dans `.env.local`
   (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`). Cette clé reste **côté serveur**.
3. Renseigner `APP_SECRET` (`openssl rand -hex 32`).

### Lancement
```bash
npm run dev          # http://localhost:3000
npm run build && npm start   # mode production
```
Au premier lancement, l'application crée automatiquement : le profil **Administrateur** (actif par défaut),
6 services, 7 types de démarche avec leurs circuits et 4 modèles de documents (tous modifiables dans
Paramètres). **Aucune donnée métier** n'est créée. Pour tester : *Paramètres → Données → Charger des données de
démonstration* (profils par rôle, 14 demandes à tous les statuts, 6 courriers).

> Sans variables Supabase, `npm run dev` utilise un stockage local (`.data/`) pour développer ou tester sans compte.
> Ce mode est refusé en production (sauf `NZ_LOCAL_DB=1`, réservé aux tests).

## 2. Déploiement sur Vercel
1. Pousser le dépôt sur GitHub puis **Vercel → Add New → Project** (framework Next.js détecté).
2. **Settings → Environment Variables** : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_SECRET`,
   `NEXT_PUBLIC_APP_URL` (URL finale, ex. `https://nzahia.vercel.app`).
3. Déployer. Limite Vercel : corps de requête ≈ 4,5 Mo → les pièces sont limitées à **4 Mo** (les photos prises
   avec la caméra sont réduites automatiquement avant l'envoi).
4. Vérifier *Paramètres → Général → URL publique* : elle sert dans les QR codes.

## 3. Installer la PWA
- **Android / Chrome** : menu ⋮ → *Installer l'application* (ou bannière « Ajouter à l'écran d'accueil »).
- **iPhone / Safari** : Partager → *Sur l'écran d'accueil*.
- **Ordinateur (Chrome/Edge)** : icône d'installation dans la barre d'adresse.
Le service worker ne met **aucune donnée en cache** (données personnelles) ; hors connexion, un message s'affiche.
Régénérer les icônes : `npm run icons`.

## 4. Utilisation — scénario type
1. Ouvrir l'app (aucun login) → *Tableau de bord*.
2. Profil **Agent d'accueil** → *Nouvelle demande* (citoyen, démarche, pièces par caméra/fichier) → référence
   `NZA-DC-AAAA-NNN` + **reçu de dépôt PDF** avec QR de suivi.
3. Changer de profil actif pour faire circuler le dossier : *Agent de service → Chef de service → Maire* (chaque profil
   ne voit que les actions de son étape ; avis favorable / défavorable / compléments + commentaire).
4. Statut *Validé* → **Générer le document officiel** (PDF figé : en-tête, signature du Maire, QR de vérification).
5. **Marquer comme remis** (confirmation, date enregistrée) → *Clôturer*.

Scénario vérifié de bout en bout avec un navigateur automatisé (voir « Tests » ci-dessous).

## 5. Architecture
```
supabase/schema.sql          Script SQL complet (RLS activé, aucune politique)
src/lib/db/                  Couche d'accès isolée : adapter.ts (interface), supabase.ts, local.ts (dev)
src/lib/session.ts           « Profil actif » (cookie), PIN, requireSession(action) — seul point à changer pour une vraie auth
src/lib/permissions.ts       Menus visibles et actions par rôle (appliqués aussi côté serveur)
src/lib/workflow.ts          Moteur du circuit (étapes, statuts, retards)
src/lib/bootstrap.ts         Initialisation : admin + configuration par défaut
src/lib/pdf/                 Reçu, document officiel, bordereau, rapport (jsPDF + QR)
src/lib/{queries,reports,dashboard,audit,settings,references,demo}.ts
src/app/actions/             Server actions (requests, mails, admin, session) — toutes passent par requireSession()
src/app/api/                 upload, files, branding, pdf/*, export/* (routes serveur, clé service)
src/app/(app)/               Pages : tableau de bord, demandes, courrier, dossiers, documents, rapports, agents, paramètres, recherche
src/app/(public)/            /suivi/[code] et /verifier/[code] (QR) — aucune donnée personnelle exposée
src/components/              Shell, formulaires, uploader, graphiques, composants ui/ (style shadcn)
```
Tables : `agents, services, citizens, requests, request_steps, request_types, documents, mails, audit_logs, settings,
document_templates` — chacune avec `id, created_at, updated_at, created_by, deleted_at` (suppression logique).

### Ajouter plus tard une vraie authentification
`agents.user_id` existe déjà. Il suffit de réécrire `getSession()` (`src/lib/session.ts`) pour déduire l'agent de
l'utilisateur authentifié (ex. Supabase Auth) au lieu du cookie, et de retirer le sélecteur de profil. Les permissions,
l'audit et les actions n'ont pas à changer. Les modules des phases 2-3 (État civil, Recettes, Services techniques,
Autorisations, Personnel, Réunions) sont déjà listés « Bientôt disponible » ; ajouter une entrée dans `shell.tsx` /
`permissions.ts`, une table et ses pages.

## 6. Sécurité et conformité — à lire
- Clé service uniquement côté serveur ; RLS activé et **aucune politique** : le navigateur ne peut pas lire la base.
- **Sans login, le « profil actif » n'est pas une authentification** : toute personne ayant l'URL peut choisir n'importe
  quel profil. L'option *Verrouillage par code PIN* (Paramètres → Sécurité, désactivée par défaut) limite l'accès à
  l'interface **et aux API** (cookie signé, verrouillage après inactivité), mais reste un code partagé. Pour un usage réel
  avec données personnelles, déployez derrière une protection d'accès (ex. *Vercel Deployment Protection*) ou activez une
  authentification individuelle.
- **Journal d'audit** : création, consultation (dossiers et documents), modification, validation/rejet, remise,
  clôture, archivage, export, paramètres — avec profil actif, date et appareil.
- Pages publiques des QR : suivi = référence, type, statut, dates ; vérification = n° du document, date, titulaire masqué.
- Sauvegarde : *Paramètres → Données* (JSON ou Excel). Les fichiers joints restent dans le bucket Supabase `nzahia-files`
  (à sauvegarder depuis Supabase).
- ⚠️ Vérifier avant la mise en production les obligations ivoiriennes sur les **données personnelles** (loi n° 2013-450,
  ARTCI), l'**état civil**, les **archives** et les **finances publiques**. Le logiciel **ne remplace pas** les registres
  officiels d'état civil ni la comptabilité publique.

## 7. Tests effectués
- `tsc --noEmit`, `eslint` et `next build` sans erreur.
- `supabase/schema.sql` exécuté sur un moteur PostgreSQL (PGlite) : 11 tables, RLS partout, 0 politique, trigger `updated_at`.
- Scénario navigateur (Playwright, build de production, stockage local) : ouverture sans login → démo → création d'une
  demande avec pièce → reçu PDF → circuit accueil/agent/chef/maire en changeant de profil → document officiel PDF →
  remise → page de suivi publique ; refus d'accès des menus et API réservés ; verrouillage PIN (UI et API) ;
  exports rapport PDF/Excel, sauvegarde JSON/Excel, bordereau de courrier.
- **Non testé ici** : le branchement à un vrai projet Supabase (aucun accès réseau/identifiants dans cet environnement).
  L'adaptateur `src/lib/db/supabase.ts` suit l'interface testée avec l'adaptateur local ; faites un premier essai sur un
  projet Supabase de test (créer une demande, téléverser une pièce, générer un document).
