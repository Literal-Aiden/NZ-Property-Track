-- Rent & Reno: sync across devices.
-- Run this once in the Supabase dashboard: SQL Editor → New query → paste all of this → Run.
-- Safe to run again (it skips or replaces what already exists).

-- ── Properties ─────────────────────────────────────────────────────────────
-- One row per property per user. The property's whole JSON is in `data`, the same shape the app keeps in
-- localStorage, so the app's code reads it unchanged. `updated` is set by the database (not the phone's clock), so
-- each device can ask for "everything changed since I last looked". A deleted property is kept as a row with
-- `deleted` true and empty data, so the delete reaches the other devices too.
create table if not exists public.props (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists props_user_updated on public.props (user_id, updated);

create or replace function public.props_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated := now(); return new; end $$;
drop trigger if exists props_touch on public.props;
create trigger props_touch before insert or update on public.props for each row execute function public.props_touch();

-- Row level security: each signed-in user can only see and change their own rows. This is enforced by the
-- database, so it holds even if someone uses the public key outside the app. (select auth.uid()) is checked once per
-- query rather than once per row.
alter table public.props enable row level security;
-- Signed-in users can reach the table through the app's API (the rules below still limit them to their own rows);
-- signed-out visitors can't reach it at all. Needed when new tables aren't exposed automatically.
revoke all on public.props from anon;
grant select, insert, update, delete on public.props to authenticated;
drop policy if exists "own rows: read" on public.props;
drop policy if exists "own rows: add" on public.props;
drop policy if exists "own rows: change" on public.props;
drop policy if exists "own rows: remove" on public.props;
create policy "own rows: read" on public.props for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows: add" on public.props for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows: change" on public.props for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: remove" on public.props for delete to authenticated using (user_id = (select auth.uid()));

-- ── Files (receipts, progress photos, cover photos, Healthy Homes reports) ─
-- A private bucket. Each file is stored at <user id>/<file id>, and a user can only reach their own folder.
-- Photos are already scaled to 1600px by the app; 10 MB allows for large PDFs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "own files: read" on storage.objects;
drop policy if exists "own files: add" on storage.objects;
drop policy if exists "own files: change" on storage.objects;
drop policy if exists "own files: remove" on storage.objects;
create policy "own files: read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files: change" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ── Delete my account ──────────────────────────────────────────────────────
-- For the "Delete my account and data" button (NZ Privacy Act: people can ask for their data to be removed).
-- Removing the user also removes their property rows (on delete cascade). The app deletes their files from storage
-- first, since Supabase doesn't let the database remove storage files directly.
create or replace function public.delete_me() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- ── Keep-alive ─────────────────────────────────────────────────────────────
-- Free Supabase projects pause after a week without use. A scheduled GitHub workflow
-- (.github/workflows/keepalive.yml) calls this every few days, which counts as use. It reads no data.
-- Not needed once the project is on a paid plan.
create or replace function public.ping() returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- ── Supabase's own helper ──────────────────────────────────────────────────
-- Supabase adds an event trigger (ensure_rls → rls_auto_enable) that turns on row level security for any new table
-- in public. It keeps working without this grant; this only stops it being called through the API.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- ── Suggestions ────────────────────────────────────────────────────────────
-- From the Suggestions card in Settings. Anyone can send one, signed in or not, but nobody can read them through the
-- API: they're read in the Supabase dashboard (Table Editor → suggestions). Signed in, user_id is the sender's account
-- (it must be their own; signed out it must be empty), and deleting the account deletes their suggestions. `device` is
-- a short line like "iPhone/iPad · Safari · app · 393×852 · auto".
create table if not exists public.suggestions (
  id bigint generated always as identity primary key,
  created timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  name text check (char_length(name) <= 100),
  body text not null check (char_length(body) between 1 and 4000),
  device text check (char_length(device) <= 400)
);
alter table public.suggestions enable row level security;
revoke all on public.suggestions from anon, authenticated;
grant insert (name, body, device, user_id) on public.suggestions to anon, authenticated;
drop policy if exists "anyone: send" on public.suggestions;
create policy "anyone: send" on public.suggestions for insert to anon, authenticated
  with check (user_id is not distinct from (select auth.uid()));

-- The sharing rules below replace the props and file rules above (each is dropped and created again), so run the
-- whole file, top to bottom.
-- ── Sharing with a team or partner ─────────────────────────────────────────
-- A portfolio belongs to its owner (props.user_id = owner). The owner invites people by email (invites); when one of
-- them signs in with that email and joins (accept_invite), a row in shares lets them reach the owner's properties and
-- files, and add and change them. A person is in at most one shared portfolio (shares.member is unique), and can't
-- join one while others share theirs. The owner removes a member, or a member leaves, by deleting their shares row;
-- their own properties are untouched in their account all along.
create table if not exists public.shares (
  owner uuid not null references auth.users (id) on delete cascade,
  member uuid not null unique references auth.users (id) on delete cascade,
  email text,
  added timestamptz not null default now(),
  primary key (owner, member),
  check (owner <> member)
);
create table if not exists public.invites (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  created timestamptz not null default now(),
  primary key (owner, email)
);
alter table public.shares enable row level security;
alter table public.invites enable row level security;
revoke all on public.shares, public.invites from anon, authenticated;
grant select, delete on public.shares to authenticated;
grant select, insert, delete on public.invites to authenticated;

-- The portfolios this user can reach: their own, plus the one they're a member of. security definer, so the rules on
-- shares don't apply inside it.
create or replace function public.spaces() returns setof uuid language sql stable security definer set search_path = '' as $$
  select auth.uid() union select s.owner from public.shares s where s.member = auth.uid()
$$;
revoke all on function public.spaces() from public, anon;
grant execute on function public.spaces() to authenticated;

-- shares: the owner sees and removes members; a member sees and removes (leaves) their own row.
drop policy if exists "team: read" on public.shares;
drop policy if exists "team: remove" on public.shares;
create policy "team: read" on public.shares for select to authenticated using (owner = (select auth.uid()) or member = (select auth.uid()));
create policy "team: remove" on public.shares for delete to authenticated using (owner = (select auth.uid()) or member = (select auth.uid()));
-- invites: only a portfolio's owner, not while they're a member of someone else's, and not themselves.
drop policy if exists "invites: read" on public.invites;
drop policy if exists "invites: add" on public.invites;
drop policy if exists "invites: remove" on public.invites;
create policy "invites: read" on public.invites for select to authenticated using (owner = (select auth.uid()));
create policy "invites: add" on public.invites for insert to authenticated with check (
  owner = (select auth.uid()) and email <> lower(coalesce((select auth.jwt()) ->> 'email', ''))
  and not exists (select 1 from public.shares s where s.member = (select auth.uid())));
create policy "invites: remove" on public.invites for delete to authenticated using (owner = (select auth.uid()));

-- props: own rows, or the shared portfolio's. The database notes who changed a row last (by_email), for the
-- "Last changed by" line on a shared property.
alter table public.props add column if not exists by_email text;
create or replace function public.props_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated := now(); new.by_email := auth.jwt() ->> 'email'; return new; end $$;
drop policy if exists "own rows: read" on public.props;
drop policy if exists "own rows: add" on public.props;
drop policy if exists "own rows: change" on public.props;
drop policy if exists "own rows: remove" on public.props;
create policy "own rows: read" on public.props for select to authenticated using (user_id in (select public.spaces()));
create policy "own rows: add" on public.props for insert to authenticated with check (user_id in (select public.spaces()));
create policy "own rows: change" on public.props for update to authenticated using (user_id in (select public.spaces())) with check (user_id in (select public.spaces()));
create policy "own rows: remove" on public.props for delete to authenticated using (user_id in (select public.spaces()));

-- Files: the same, by the folder at the start of the path (<owner id>/<file id>).
drop policy if exists "own files: read" on storage.objects;
drop policy if exists "own files: add" on storage.objects;
drop policy if exists "own files: change" on storage.objects;
drop policy if exists "own files: remove" on storage.objects;
create policy "own files: read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] in (select public.spaces()::text));
create policy "own files: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] in (select public.spaces()::text));
create policy "own files: change" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] in (select public.spaces()::text));
create policy "own files: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] in (select public.spaces()::text));

-- What the app checks each sync: which portfolio to use (space), its owner's email, its members, the invites its
-- owner has sent (invited), and invites waiting for this person (invites).
create or replace function public.team_info() returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as id, lower(coalesce(auth.jwt() ->> 'email', '')) as email),
  sp as (select coalesce((select s.owner from public.shares s, me where s.member = me.id), (select id from me)) as owner)
  select jsonb_build_object(
    'space', (select owner from sp),
    'owner_email', (select u.email from auth.users u, sp where u.id = sp.owner),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', s.member, 'email', s.email) order by s.added) from public.shares s, sp where s.owner = sp.owner), '[]'),
    'invited', coalesce((select jsonb_agg(i.email order by i.created) from public.invites i, sp where i.owner = sp.owner), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('owner', i.owner, 'email', u.email) order by i.created) from public.invites i join auth.users u on u.id = i.owner, me where i.email = me.email), '[]')
  )
$$;
-- Join a portfolio you were invited to.
create or replace function public.accept_invite(o uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.invites where owner = o and email = e) then raise exception 'That invite has been cancelled'; end if;
  if exists (select 1 from public.shares where owner = auth.uid()) then raise exception 'Others share your properties'; end if;
  if exists (select 1 from public.shares where member = auth.uid()) then raise exception 'You already share someone''s properties'; end if;
  insert into public.shares (owner, member, email) values (o, auth.uid(), e);
  -- Their other invites go, and any they'd sent themselves: only one shared portfolio per person.
  delete from public.invites where email = e or owner = auth.uid();
end $$;
create or replace function public.decline_invite(o uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.invites where owner = o and email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
revoke all on function public.team_info(), public.accept_invite(uuid), public.decline_invite(uuid) from public, anon;
grant execute on function public.team_info(), public.accept_invite(uuid), public.decline_invite(uuid) to authenticated;
