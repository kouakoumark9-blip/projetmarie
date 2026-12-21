-- =====================================================================
-- Mairie de Téhini : schéma Supabase (PostgreSQL) — Phase 1
-- À exécuter dans Supabase > SQL Editor (une seule fois).
--
-- SÉCURITÉ : RLS activé sur toutes les tables et AUCUNE politique n'est
-- créée. Les rôles « anon » et « authenticated » n'ont donc aucun accès :
-- seule la clé service (SUPABASE_SERVICE_ROLE_KEY), utilisée uniquement
-- côté serveur Next.js, peut lire/écrire. Le bucket de fichiers est privé.
-- =====================================================================


-- Mise à jour automatique de updated_at
create or replace function public.nz_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Colonnes communes : id, created_at, updated_at, created_by, deleted_at (suppression logique)
-- created_by = id de l'agent (profil actif) ; pas de clé étrangère pour rester indépendant d'une future authentification.

create table public.services (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  code        text not null,
  name        text not null,
  active      boolean not null default true
);

create table public.agents (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid,
  deleted_at     timestamptz,
  user_id        uuid,            -- réservé : lien futur vers Supabase Auth (auth.users.id)
  name           text not null,
  function_title text not null,
  service_id     uuid references public.services(id),
  role           text not null check (role in ('accueil','agent','chef','sg','maire','admin')),
  active         boolean not null default true
);

create table public.citizens (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  last_name   text not null,
  first_names text not null,
  phone       text,
  email       text,
  id_type     text,
  id_number   text,
  birth_date  date,
  birth_place text,
  address     text
);

create table public.document_templates (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  code        text not null,
  name        text not null,
  title       text not null,
  body        text not null,       -- texte avec variables {{citoyen_complet}}, {{adresse}}, …
  active      boolean not null default true
);

create table public.request_types (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid,
  deleted_at        timestamptz,
  code              text not null,
  label             text not null,
  service_id        uuid references public.services(id),
  circuit           jsonb not null default '[]',   -- [{role,label,kind}] : circuit de validation configurable
  delay_days        int  not null default 7,
  produces_document boolean not null default false,
  template_id       uuid references public.document_templates(id),
  active            boolean not null default true
);

create table public.requests (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid,
  deleted_at    timestamptz,
  reference     text not null,                 -- ex. TEH-DC-2026-001
  year          int  not null,
  seq           int  not null,
  citizen_id    uuid not null references public.citizens(id),
  type_id       uuid not null references public.request_types(id),
  service_id    uuid references public.services(id),
  priority      text not null default 'normale' check (priority in ('basse','normale','haute','urgente')),
  due_date      date,
  status        text not null default 'recu' check (status in
                ('recu','a_completer','en_cours','en_attente_validation','valide','rejete','pret_a_remettre','remis','cloture')),
  subject       text,
  description   text,
  current_step  int  not null default 0,
  tracking_code text not null,                 -- code du QR de suivi public
  delivered_at  timestamptz,
  delivered_by  uuid,
  closed_at     timestamptz,
  archived      boolean not null default false,
  assigned_to   uuid references public.agents(id)   -- agent chargé du dossier
);

-- Étapes du circuit, commentaires et événements de suivi d'un dossier
create table public.request_steps (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  request_id  uuid not null references public.requests(id),
  kind        text not null check (kind in ('step','comment','event')),
  step_index  int,
  step_label  text,
  role        text,
  state       text check (state in ('pending','done')),
  decision    text check (decision in ('favorable','defavorable','complements')),
  comment     text,
  agent_id    uuid,
  agent_name  text,
  acted_at    timestamptz
);

create table public.mails (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid,
  deleted_at     timestamptz,
  direction      text not null check (direction in ('entrant','sortant')),
  reference      text not null,                -- TEH-CE-2026-001 (entrant) / TEH-CS-2026-001 (sortant)
  year           int  not null,
  seq            int  not null,
  mail_date      date not null,
  correspondent  text not null,
  subject        text not null,
  service_id     uuid references public.services(id),
  priority       text not null default 'normale' check (priority in ('basse','normale','haute','urgente')),
  status         text not null default 'recu' check (status in ('recu','affecte','en_traitement','repondu','envoye','archive')),
  assigned_to    uuid,
  response       text,
  linked_mail_id uuid references public.mails(id),
  request_id     uuid references public.requests(id),
  sent_date      date,
  notes          text
);

create table public.documents (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid,
  deleted_at        timestamptz,
  name              text not null,
  kind              text not null check (kind in ('piece','officiel','courrier','autre')),
  doc_type          text,
  request_id        uuid references public.requests(id),
  mail_id           uuid references public.mails(id),
  service_id        uuid references public.services(id),
  year              int  not null,
  reference         text,                      -- n° du document officiel (TEH-DOC-2026-001)
  verification_code text,                      -- code du QR de vérification
  storage_path      text,                      -- chemin dans le bucket « tehini-files »
  mime              text,
  size              bigint,
  template_id       uuid references public.document_templates(id),
  delivered_at      timestamptz,
  delivered_by      uuid,
  archived          boolean not null default false
);

create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),   -- date de l'action
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  entity_ref  text,
  agent_id    uuid,                                 -- profil actif
  agent_name  text,
  device      text,                                 -- appareil (user-agent | IP)
  details     jsonb
);

create table public.settings (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  key         text not null,
  value       jsonb
);

-- ---------- Index et contraintes d'unicité ----------
create table public.records (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid,
  deleted_at  timestamptz,
  kind        text not null,                 -- clé du registre (naissances, marches, voirie, fourriere…) : voir src/lib/registres.ts
  reference   text not null,
  year        int  not null,
  seq         int  not null,
  entry_date  date not null,
  title       text not null,
  party       text,
  amount      numeric,
  status      text not null,
  notes       text,
  data        jsonb not null default '{}'::jsonb,
  verif_code  text,                          -- QR d'authentification (créé à la 1re délivrance)
  issued_at   timestamptz
);
create unique index records_kind_year_seq_uq on public.records (kind, year, seq);
create unique index records_reference_uq     on public.records (reference);
create unique index records_verif_uq on public.records (verif_code) where verif_code is not null;
create index records_kind_idx                on public.records (kind, entry_date desc);

create unique index requests_year_seq_uq   on public.requests (year, seq);
create unique index requests_reference_uq  on public.requests (reference);
create unique index requests_tracking_uq   on public.requests (tracking_code);
create unique index mails_dir_year_seq_uq  on public.mails (direction, year, seq);
create unique index mails_reference_uq     on public.mails (reference);
create unique index documents_reference_uq on public.documents (reference) where reference is not null;
create unique index documents_verif_uq     on public.documents (verification_code) where verification_code is not null;
create unique index settings_key_uq        on public.settings (key) where deleted_at is null;
create unique index request_types_code_uq  on public.request_types (code) where deleted_at is null;
create unique index templates_code_uq      on public.document_templates (code) where deleted_at is null;
create index requests_status_idx   on public.requests (status);
create index requests_citizen_idx  on public.requests (citizen_id);
create index steps_request_idx     on public.request_steps (request_id, created_at);
create index documents_request_idx on public.documents (request_id);
create index documents_mail_idx    on public.documents (mail_id);
create index audit_created_idx     on public.audit_logs (created_at desc);

-- ---------- Triggers updated_at, RLS (aucune politique) et révocation des accès publics ----------
do $$
declare t text;
begin
  foreach t in array array['services','agents','citizens','document_templates','request_types','requests',
                           'request_steps','mails','documents','audit_logs','settings','records']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.nz_touch_updated_at()', t || '_touch', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- Stockage : bucket PRIVÉ pour les pièces jointes et documents générés ----------
do $$
begin
  if to_regnamespace('storage') is not null then
    insert into storage.buckets (id, name, public) values ('tehini-files', 'tehini-files', false)
    on conflict (id) do update set public = false;
    -- Aucune politique sur storage.objects : seul le serveur (clé service) accède aux fichiers.
  end if;
end $$;
