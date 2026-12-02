-- „Was essen wir?" – Datenbank-Schema für ein NEUES, eigenes Supabase-Projekt.
-- Einmalig im Supabase-Dashboard unter „SQL Editor“ einfügen und „Run“ klicken.
-- Mehrfaches Ausführen ist unschädlich.

-- Ein Haushalt = eure Familie. Mitglieder sehen nur die Daten ihres Haushalts.
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Familie',
  join_code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create unique index if not exists members_one_household_per_user on public.members(user_id);

-- Alle App-Daten als Datensätze: coll = Art (dish, ing, plan, hist, manual, checked, have, freq, setting), id = Schlüssel.
create table if not exists public.records (
  household_id uuid not null references public.households(id) on delete cascade,
  coll text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (household_id, coll, id)
);
create index if not exists records_changes on public.records(household_id, updated_at);

-- Zähler für KI-Anfragen (Tageslimit, Kostenkontrolle)
create table if not exists public.ai_usage (
  household_id uuid not null references public.households(id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (household_id, day)
);

-- Zeitstempel bei jeder Änderung setzen (Grundlage der Synchronisierung)
create or replace function public.touch_record() returns trigger language plpgsql as $$
begin new.updated_at := clock_timestamp(); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records for each row execute function public.touch_record();

-- Hilfsfunktion: Gehört der angemeldete Nutzer zu diesem Haushalt?
create or replace function public.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = hid and user_id = auth.uid());
$$;

-- Zugriffsschutz (Row Level Security)
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.records enable row level security;
alter table public.ai_usage enable row level security;

drop policy if exists "households: lesen als Mitglied" on public.households;
create policy "households: lesen als Mitglied" on public.households for select using (public.is_member(id));
drop policy if exists "households: umbenennen als Mitglied" on public.households;
create policy "households: umbenennen als Mitglied" on public.households for update using (public.is_member(id));

drop policy if exists "members: Haushalt sehen" on public.members;
create policy "members: Haushalt sehen" on public.members for select using (public.is_member(household_id));
drop policy if exists "members: selbst austreten" on public.members;
create policy "members: selbst austreten" on public.members for delete using (user_id = auth.uid());

drop policy if exists "records: alles als Mitglied" on public.records;
create policy "records: alles als Mitglied" on public.records for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));
-- ai_usage: kein direkter Zugriff aus der App (nur der Server-Baustein mit Service-Schlüssel)

-- Haushalt anlegen (der Anlegende wird automatisch Mitglied)
create or replace function public.create_household(hname text default 'Familie') returns public.households
language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then raise exception 'Du gehörst bereits zu einem Haushalt'; end if;
  insert into households(name) values (coalesce(nullif(trim(hname), ''), 'Familie')) returning * into h;
  insert into members(household_id, user_id) values (h.id, auth.uid());
  return h;
end $$;

-- Mit Einladungscode beitreten
create or replace function public.join_household(code text) returns public.households
language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  select * into h from households where join_code = upper(trim(code));
  if h.id is null then raise exception 'Code nicht gefunden'; end if;
  insert into members(household_id, user_id) values (h.id, auth.uid()) on conflict do nothing;
  return h;
end $$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.join_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;

-- Zugriffsrechte ausdrücklich vergeben (nötig, wenn „Grant API access to new tables automatically“ aus ist).
-- Welche Zeilen jemand sieht, regelt weiterhin Row Level Security oben.
grant usage on schema public to authenticated, service_role;
grant select, update on public.households to authenticated;
grant select, delete on public.members to authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant all on public.households, public.members, public.records, public.ai_usage to service_role;
grant execute on function public.is_member(uuid) to authenticated;

-- Echtzeit-Updates für die Synchronisierung
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;

-- ---------- 2.5: KI-Teller ----------
-- Zähler für erzeugte Teller-Bilder (eigenes Tageslimit, siehe PLATE_DAILY_LIMIT)
alter table public.ai_usage add column if not exists plates int not null default 0;
-- Öffentlicher Bilderspeicher: lesen per (nicht erratbarer) Adresse, schreiben nur der Server-Baustein
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plates', 'plates', true, 4194304, array['image/webp', 'image/png'])
on conflict (id) do nothing;
