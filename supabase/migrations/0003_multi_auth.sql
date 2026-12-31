-- ============================================================================
-- 0003_multi_auth.sql
-- Adds support for Google OAuth, Phone OTP, Magic Link, safe self-upgrade to
-- ROLE_OWNER, owner-scoped image uploads, and owner-scoped inquiry inbox.
--
-- Safe to run multiple times (idempotent). Run AFTER 0002_security_fixes.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Support Phone-only users & track provider / onboarding state
-- ----------------------------------------------------------------------------
alter table public.profiles
  alter column email drop not null;

alter table public.profiles
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists auth_provider text;

create unique index if not exists idx_profiles_phone_unique
  on public.profiles (phone)
  where phone is not null and phone <> '';

-- ----------------------------------------------------------------------------
-- 2. Update handle_new_user() for Email, Google/OAuth, Magic Link & Phone OTP
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_role text;
  user_email text;
  user_phone text;
  display_name text;
  avatar text;
  provider text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'ROLE_USER');
  if requested_role not in ('ROLE_USER', 'ROLE_OWNER') then
    requested_role := 'ROLE_USER';
  end if;

  user_email := nullif(lower(btrim(coalesce(new.email, ''))), '');
  user_phone := nullif(
    regexp_replace(coalesce(new.phone, new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g'),
    ''
  );

  display_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    case when user_email is not null then split_part(user_email, '@', 1) end,
    case when user_phone is not null then 'User ' || right(user_phone, 4) end,
    'Livio User'
  );

  avatar := nullif(
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    ),
    ''
  );

  provider := coalesce(new.raw_app_meta_data ->> 'provider', 'email');

  -- Link legacy unlinked profile only when email is verified
  if user_email is not null and new.email_confirmed_at is not null then
    update public.profiles
      set auth_id = new.id,
          profile_picture = coalesce(profile_picture, avatar),
          auth_provider = coalesce(auth_provider, provider)
      where email = user_email
        and auth_id is null;
    if found then
      return new;
    end if;
  end if;

  insert into public.profiles (auth_id, email, phone, name, profile_picture, role, auth_provider)
  values (
    new.id,
    user_email,
    user_phone,
    display_name,
    avatar,
    requested_role,
    provider
  )
  on conflict (auth_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Safe RPC for post-login onboarding: upgrade caller ROLE_USER -> ROLE_OWNER
--    Never grants ROLE_ADMIN and always operates strictly on auth.uid().
-- ----------------------------------------------------------------------------
create or replace function public.upgrade_to_owner()
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  updated_role text;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  update public.profiles
    set role = 'ROLE_OWNER',
        onboarding_completed = true,
        updated_at = now()
    where auth_id = caller_id
      and role = 'ROLE_USER'
    returning role into updated_role;

  if updated_role is null then
    select role into updated_role
      from public.profiles
      where auth_id = caller_id;
  end if;

  return updated_role;
end;
$$;

revoke execute on function public.upgrade_to_owner() from public, anon;
grant  execute on function public.upgrade_to_owner() to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Update protect_profile_columns() to still guard auth_provider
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
     or new.auth_provider is distinct from old.auth_provider
     or new.created_at is distinct from old.created_at then
    raise exception 'Cannot modify restricted profile fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Owner-scoped image uploads in `pg-images` bucket
--    Owners upload strictly under listings/<auth_uid>/*; admins anywhere.
-- ----------------------------------------------------------------------------
drop policy if exists "pg_images_owner_write" on storage.objects;
create policy "pg_images_owner_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pg-images'
    and public.is_staff()
    and (storage.foldername(name))[1] = 'listings'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and lower(name) ~ '\.(jpg|jpeg|png|webp|avif)$'
  );

drop policy if exists "pg_images_owner_update" on storage.objects;
create policy "pg_images_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'pg-images'
    and public.is_staff()
    and (storage.foldername(name))[1] = 'listings'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'pg-images'
    and public.is_staff()
    and (storage.foldername(name))[1] = 'listings'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and lower(name) ~ '\.(jpg|jpeg|png|webp|avif)$'
  );

drop policy if exists "pg_images_owner_delete" on storage.objects;
create policy "pg_images_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pg-images'
    and public.is_staff()
    and (storage.foldername(name))[1] = 'listings'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- ----------------------------------------------------------------------------
-- 6. Owner-scoped inquiries inbox (read & update status for own properties)
-- ----------------------------------------------------------------------------
drop policy if exists "inquiries_owner_select" on public.inquiries;
create policy "inquiries_owner_select" on public.inquiries
  for select to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = inquiries.pg_id
        and p.owner_id = (select public.current_profile_id())
    )
  );

drop policy if exists "inquiries_owner_update" on public.inquiries;
create policy "inquiries_owner_update" on public.inquiries
  for update to authenticated
  using (
    exists (
      select 1 from public.pgs p
      where p.id = inquiries.pg_id
        and p.owner_id = (select public.current_profile_id())
    )
  )
  with check (
    status in ('PENDING', 'CONTACTED', 'RESOLVED')
    and exists (
      select 1 from public.pgs p
      where p.id = inquiries.pg_id
        and p.owner_id = (select public.current_profile_id())
    )
  );
