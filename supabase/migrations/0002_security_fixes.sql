-- ============================================================================
-- 0002_security_fixes.sql
-- Hardens RLS policies, column protections, triggers, constraints, storage
-- bucket restrictions, and SECURITY DEFINER function exposure.
--
-- Safe to run multiple times (idempotent).
-- Review and apply in Supabase SQL Editor or via psql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Harden SECURITY DEFINER trigger functions & public helpers
--    Revoke direct EXECUTE on trigger functions from public/anon/authenticated.
--    Note: current_profile_id(), is_admin(), and is_staff() are used inside RLS
--    policies, so authenticated needs EXECUTE on them (with safe search_path).
-- ----------------------------------------------------------------------------
create or replace function public.current_profile_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select id from public.profiles where auth_id = (select auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select role = 'ROLE_ADMIN' from public.profiles where auth_id = (select auth.uid())),
    false
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select role in ('ROLE_ADMIN', 'ROLE_OWNER') from public.profiles where auth_id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.current_profile_id() from public, anon;
grant  execute on function public.current_profile_id() to authenticated, service_role;

revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated, service_role;

revoke execute on function public.is_staff() from public, anon;
grant  execute on function public.is_staff() to authenticated, service_role;

-- Harden refresh_pg_rating() search_path and revoke direct execution
create or replace function public.refresh_pg_rating()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  target bigint;
begin
  target := coalesce(new.pg_id, old.pg_id);
  update public.pgs p set
    rating = (
      select coalesce(round(avg(r.rating)::numeric, 2)::double precision, 0)
      from public.reviews r where r.pg_id = target
    ),
    reviews_count = (
      select count(*) from public.reviews r where r.pg_id = target
    )
  where p.id = target;
  return coalesce(new, old);
end;
$$;

revoke execute on function public.refresh_pg_rating() from public, anon, authenticated;

-- Fix handle_new_user(): prevent account takeover via unverified email conflict
-- and disallow self-assigning ROLE_ADMIN.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'ROLE_USER');
  if requested_role not in ('ROLE_USER', 'ROLE_OWNER') then
    requested_role := 'ROLE_USER';
  end if;

  insert into public.profiles (auth_id, email, name, phone, role)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    requested_role
  )
  on conflict (email) do update
    set auth_id = excluded.auth_id
    where public.profiles.auth_id is null
      and new.email_confirmed_at is not null;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Protect restricted columns on public.profiles (blocks privilege escalation)
-- ----------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or coalesce((select auth.jwt() ->> 'role'), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.auth_id is distinct from old.auth_id
     or new.legacy_id is distinct from old.legacy_id
     or new.email is distinct from old.email
     or new.role is distinct from old.role
     or new.created_at is distinct from old.created_at then
    raise exception 'Cannot modify restricted profile fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_columns on public.profiles;
create trigger trg_protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ----------------------------------------------------------------------------
-- 3. Public non-PII profiles table (for listing owner & review author names)
--    Replaces open SELECT on public.profiles without exposing email/phone/bio.
-- ----------------------------------------------------------------------------
create table if not exists public.public_profiles (
  id   uuid primary key references public.profiles (id) on delete cascade,
  name text not null,
  role text not null default 'ROLE_USER'
       check (role in ('ROLE_USER', 'ROLE_OWNER', 'ROLE_ADMIN'))
);

alter table public.public_profiles enable row level security;

revoke all on table public.public_profiles from anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

drop policy if exists "public_profiles_select" on public.public_profiles;
create policy "public_profiles_select" on public.public_profiles
  for select using (true);

insert into public.public_profiles (id, name, role)
select id, name, role from public.profiles
on conflict (id) do update
  set name = excluded.name,
      role = excluded.role;

create or replace function public.sync_public_profile()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.public_profiles (id, name, role)
  values (new.id, new.name, new.role)
  on conflict (id) do update
    set name = excluded.name,
        role = excluded.role;
  return new;
end;
$$;

revoke execute on function public.sync_public_profile() from public, anon, authenticated;

drop trigger if exists trg_sync_public_profile on public.profiles;
create trigger trg_sync_public_profile
  after insert or update of name, role on public.profiles
  for each row execute function public.sync_public_profile();

-- ----------------------------------------------------------------------------
-- 4. Lock down public.profiles RLS (fixes public PII leak)
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (auth_id = (select auth.uid()) or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth_id = (select auth.uid()))
  with check (auth_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 5. Harden public.pgs RLS & enforce workflow / rating integrity
-- ----------------------------------------------------------------------------
create or replace function public.protect_pg_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or coalesce((select auth.jwt() ->> 'role'), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('DRAFT', 'PENDING_VERIFICATION') then
      new.status := 'PENDING_VERIFICATION';
    end if;
    new.rating := null;
    new.reviews_count := 0;
    return new;
  end if;

  -- UPDATE: non-admins cannot reassign owner, spoof rating/reviews_count,
  -- or promote status to APPROVED/REJECTED/SUSPENDED.
  if new.owner_id is distinct from old.owner_id
     or new.rating is distinct from old.rating
     or new.reviews_count is distinct from old.reviews_count then
    raise exception 'Cannot modify restricted listing fields'
      using errcode = '42501';
  end if;

  if new.status is distinct from old.status
     and new.status not in ('DRAFT', 'PENDING_VERIFICATION', 'ARCHIVED') then
    raise exception 'Only administrators can set listing status to %', new.status
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_pg_fields on public.pgs;
create trigger trg_protect_pg_fields
  before insert or update on public.pgs
  for each row execute function public.protect_pg_fields();

drop policy if exists "pgs_select" on public.pgs;
create policy "pgs_select" on public.pgs
  for select
  using (
    status = 'APPROVED'
    or (select auth.uid()) is not null and (
      public.is_admin()
      or owner_id = (select public.current_profile_id())
    )
  );

drop policy if exists "pgs_insert" on public.pgs;
create policy "pgs_insert" on public.pgs
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.is_staff() and owner_id = (select public.current_profile_id()))
  );

drop policy if exists "pgs_update" on public.pgs;
create policy "pgs_update" on public.pgs
  for update to authenticated
  using (
    public.is_admin() or owner_id = (select public.current_profile_id())
  )
  with check (
    public.is_admin() or owner_id = (select public.current_profile_id())
  );

drop policy if exists "pgs_delete" on public.pgs;
create policy "pgs_delete" on public.pgs
  for delete to authenticated
  using (
    public.is_admin() or owner_id = (select public.current_profile_id())
  );

-- ----------------------------------------------------------------------------
-- 6. Harden public.images (add WITH CHECK on update, restrict writes to auth)
-- ----------------------------------------------------------------------------
drop policy if exists "images_insert" on public.images;
create policy "images_insert" on public.images
  for insert to authenticated
  with check (
    url ~* '^https://'
    and exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  );

drop policy if exists "images_update" on public.images;
create policy "images_update" on public.images
  for update to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  )
  with check (
    url ~* '^https://'
    and exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  );

drop policy if exists "images_delete" on public.images;
create policy "images_delete" on public.images
  for delete to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Harden amenities / pg_amenities / pg_nearby_places write policies
-- ----------------------------------------------------------------------------
drop policy if exists "amenities_admin_write" on public.amenities;
create policy "amenities_admin_write" on public.amenities
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "pg_amenities_write" on public.pg_amenities;
create policy "pg_amenities_write" on public.pg_amenities
  for all to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  );

drop policy if exists "nearby_write" on public.pg_nearby_places;
create policy "nearby_write" on public.pg_nearby_places
  for all to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.pgs p
      where p.id = pg_id
        and (p.owner_id = (select public.current_profile_id()) or public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- 8. Harden public.reviews (rating bounds, length limit, prevent pg_id move)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'reviews_rating_range'
  ) then
    alter table public.reviews
      add constraint reviews_rating_range
      check (rating between 1 and 5) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'reviews_comment_length'
  ) then
    alter table public.reviews
      add constraint reviews_comment_length
      check (char_length(coalesce(comment, '')) <= 2000) not valid;
  end if;
end $$;

create or replace function public.protect_review_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or coalesce((select auth.jwt() ->> 'role'), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;

  if new.pg_id is distinct from old.pg_id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Cannot modify restricted review fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_review_fields on public.reviews;
create trigger trg_protect_review_fields
  before update on public.reviews
  for each row execute function public.protect_review_fields();

drop policy if exists "reviews_insert" on public.reviews;
create policy "reviews_insert" on public.reviews
  for insert to authenticated
  with check (
    (select auth.uid()) is not null
    and user_id = (select public.current_profile_id())
    and rating between 1 and 5
  );

drop policy if exists "reviews_update_own" on public.reviews;
create policy "reviews_update_own" on public.reviews
  for update to authenticated
  using (user_id = (select public.current_profile_id()))
  with check (user_id = (select public.current_profile_id()) and rating between 1 and 5);

drop policy if exists "reviews_delete" on public.reviews;
create policy "reviews_delete" on public.reviews
  for delete to authenticated
  using (
    public.is_admin() or user_id = (select public.current_profile_id())
  );

-- ----------------------------------------------------------------------------
-- 9. Harden public.favorites
-- ----------------------------------------------------------------------------
drop policy if exists "favorites_select" on public.favorites;
create policy "favorites_select" on public.favorites
  for select to authenticated
  using (user_id = (select public.current_profile_id()));

drop policy if exists "favorites_insert" on public.favorites;
create policy "favorites_insert" on public.favorites
  for insert to authenticated
  with check (user_id = (select public.current_profile_id()));

drop policy if exists "favorites_delete" on public.favorites;
create policy "favorites_delete" on public.favorites
  for delete to authenticated
  using (user_id = (select public.current_profile_id()));

-- ----------------------------------------------------------------------------
-- 10. Harden public.inquiries (prevent arbitrary status, validate fields)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'inquiries_status_check'
  ) then
    alter table public.inquiries
      add constraint inquiries_status_check
      check (status in ('PENDING', 'CONTACTED', 'RESOLVED')) not valid;
  end if;
end $$;

drop policy if exists "inquiries_insert" on public.inquiries;
create policy "inquiries_insert" on public.inquiries
  for insert
  with check (
    status = 'PENDING'
    and char_length(btrim(name)) between 1 and 200
    and char_length(btrim(email)) between 3 and 320
    and email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
    and char_length(coalesce(phone, '')) <= 30
    and char_length(coalesce(message, '')) <= 5000
  );

drop policy if exists "inquiries_admin_select" on public.inquiries;
create policy "inquiries_admin_select" on public.inquiries
  for select to authenticated
  using (public.is_admin());

drop policy if exists "inquiries_admin_update" on public.inquiries;
create policy "inquiries_admin_update" on public.inquiries
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "inquiries_admin_delete" on public.inquiries;
create policy "inquiries_admin_delete" on public.inquiries
  for delete to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 11. Harden Storage bucket `pg-images` (size cap + block SVG/HTML uploads)
-- ----------------------------------------------------------------------------
update storage.buckets
set
  file_size_limit = 5242880, -- 5 MB
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
where id = 'pg-images';

drop policy if exists "pg_images_admin_write" on storage.objects;
create policy "pg_images_admin_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pg-images'
    and public.is_admin()
    and lower(name) ~ '\.(jpg|jpeg|png|webp|avif)$'
  );

drop policy if exists "pg_images_admin_update" on storage.objects;
create policy "pg_images_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'pg-images' and public.is_admin())
  with check (
    bucket_id = 'pg-images'
    and public.is_admin()
    and lower(name) ~ '\.(jpg|jpeg|png|webp|avif)$'
  );

drop policy if exists "pg_images_admin_delete" on storage.objects;
create policy "pg_images_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pg-images' and public.is_admin());
