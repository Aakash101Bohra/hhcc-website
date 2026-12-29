-- Run AFTER the original setup and supabase-inr-update.sql.
-- This does not grant admin access to anyone. See ADMIN_SETUP.txt.
begin;

create table public.hopalong_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.hopalong_services (
  id text primary key check (id in ('school', 'family', 'pet')),
  name text not null check (length(btrim(name)) between 1 and 60),
  headline text not null check (length(btrim(headline)) between 1 and 100),
  description text not null check (length(btrim(description)) between 1 and 600),
  summary text not null check (length(btrim(summary)) between 1 and 600),
  features text[] not null check (cardinality(features) between 1 and 8 and array_position(features, null) is null and length(array_to_string(features, '')) <= 1600),
  price numeric(10,2) not null check (price >= 0),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.hopalong_content (
  key text primary key check (key in ('hero_eyebrow', 'hero_title', 'hero_highlight', 'hero_description', 'footer_tagline')),
  value text not null check (length(btrim(value)) between 1 and 1000),
  updated_at timestamptz not null default now()
);
create table public.hopalong_admin_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target text not null,
  created_at timestamptz not null default now()
);

alter table public.hopalong_feedback add column reviewed_at timestamptz;
alter table public.hopalong_feedback add column reviewed_by uuid references auth.users(id) on delete set null;
alter table public.hopalong_admins enable row level security;
alter table public.hopalong_services enable row level security;
alter table public.hopalong_content enable row level security;
alter table public.hopalong_admin_audit enable row level security;
-- No direct browser access, including for admins. All access goes through RPCs.
revoke all on public.hopalong_admins, public.hopalong_services, public.hopalong_content, public.hopalong_admin_audit from public, anon, authenticated;
grant all on public.hopalong_admins, public.hopalong_services, public.hopalong_content, public.hopalong_admin_audit to service_role;
grant usage, select on sequence public.hopalong_admin_audit_id_seq to service_role;

insert into public.hopalong_services(id, name, headline, description, summary, features, price) values
('school', 'Childcare', 'Room to play. Space to grow.',
 'For curious minds and busy little feet. Bring your child''s routines, care notes, and pickup plans together.',
 'A thoughtful approach to growing up, with play, learning, and family routines at its heart.',
 array['Play and learning', 'Individual routines and care preferences', 'School and childcare journey planning'], 1683),
('family', 'Elderly care', 'Connection at every age.',
 'More time for the people who matter. Keep older loved ones'' preferences, family visits, and appointment journeys organized.',
 'An approach centered on dignity, connection, and the everyday needs of older adults and their families.',
 array['Companionship and connection', 'Personal preferences and routines', 'Family visits and appointment journey planning'], 2244),
('pet', 'Pet care', 'For your four-legged family.',
 'Big personalities. A little extra care. Keep your companion''s details, daily needs, and vet or grooming journeys in one place.',
 'An approach to care that makes room for your companion''s personality, play, and daily routine.',
 array['Play and companionship', 'Pet profiles and care preferences', 'Vet and grooming journey planning'], 1402.50);
insert into public.hopalong_content(key, value) values
('hero_eyebrow', 'One family. Every kind of care.'),
('hero_title', E'Good care.\nFor every'),
('hero_highlight', 'kind of family.'),
('hero_description', 'One Helping Hands experience, built around the people and companions who make your world.'),
('footer_tagline', 'Helping Hands Care Centers. Care that grows with your family.');

create function public.hopalong_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hopalong_admins a join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid() and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

create function public.hopalong_catalog()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'services', (select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'headline', headline, 'description', description,
      'summary', summary, 'features', features, 'price', price, 'enabled', enabled
    ) order by case id when 'school' then 1 when 'family' then 2 else 3 end) from public.hopalong_services),
    'content', (select jsonb_object_agg(key, value) from public.hopalong_content)
  );
$$;

create function public.hopalong_admin_dashboard(p_section text default 'overview', p_query text default '', p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not public.hopalong_is_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_page is null or p_page < 0 or p_page > 100000 or p_query is null or length(p_query) > 120 then
    raise exception 'Invalid page or search.';
  end if;
  if p_section in ('overview', 'reports') then
    return jsonb_build_object(
      'summary', jsonb_build_object(
        'users', (select count(*) from auth.users where deleted_at is null),
        'activeUsers', (select count(*) from auth.users where deleted_at is null and last_sign_in_at >= now() - interval '30 days'),
        'newUsers', (select count(*) from auth.users where deleted_at is null and created_at >= now() - interval '30 days'),
        'members', (select count(*) from public.hopalong_members),
        'bookings', (select count(*) from public.hopalong_bookings),
        'scheduled', (select count(*) from public.hopalong_bookings where status = 'scheduled'),
        'feedback', (select count(*) from public.hopalong_feedback where reviewed_at is null),
        'rating', (select round(avg(rating), 1) from public.hopalong_feedback)
      ),
      'usage', (select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name,
        'total', (select count(*) from public.hopalong_bookings b where b.service_id = s.id),
        'scheduled', (select count(*) from public.hopalong_bookings b where b.service_id = s.id and b.status = 'scheduled'),
        'cancelled', (select count(*) from public.hopalong_bookings b where b.service_id = s.id and b.status = 'cancelled'),
        'bookedValue', (select coalesce(sum(price), 0) from public.hopalong_bookings b where b.service_id = s.id and b.status <> 'cancelled')
      ) order by s.id) from public.hopalong_services s),
      'audit', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from
        (select action, target, created_at from public.hopalong_admin_audit order by created_at desc, id desc limit 10) a), '[]'::jsonb)
    );
  elsif p_section = 'users' then
    select jsonb_build_object(
      'total', (select count(*) from auth.users u where u.deleted_at is null and
        (position(lower(p_query) in lower(coalesce(u.email, ''))) > 0 or position(lower(p_query) in lower(coalesce(u.raw_user_meta_data->>'name', ''))) > 0)),
      'rows', coalesce(jsonb_agg(to_jsonb(r) order by r."createdAt" desc, r.id), '[]'::jsonb)
    ) into result from (
      select u.id, u.email, coalesce(nullif(btrim(u.raw_user_meta_data->>'name'), ''), split_part(u.email, '@', 1)) as name,
        u.created_at as "createdAt", u.last_sign_in_at as "lastSignIn",
        coalesce(u.banned_until > now(), false) as banned,
        exists(select 1 from public.hopalong_admins a where a.user_id = u.id) as admin
      from auth.users u where u.deleted_at is null and
        (position(lower(p_query) in lower(coalesce(u.email, ''))) > 0 or position(lower(p_query) in lower(coalesce(u.raw_user_meta_data->>'name', ''))) > 0)
      order by u.created_at desc, u.id limit 25 offset p_page * 25
    ) r;
    return result;
  elsif p_section = 'bookings' then
    select jsonb_build_object(
      'total', (select count(*) from public.hopalong_bookings b where position(lower(p_query) in lower(b.member_name)) > 0),
      'rows', coalesce(jsonb_agg(to_jsonb(r) order by r."createdAt" desc, r.id), '[]'::jsonb)
    ) into result from (
      select b.id, b.member_name as "memberName", b.service_id as "serviceId", b.pickup, b.dropoff,
        b.starts_at as "startsAt", b.ends_at as "endsAt", b.price, b.currency, b.status,
        b.created_at as "createdAt", u.email as "ownerEmail"
      from public.hopalong_bookings b join auth.users u on u.id = b.user_id
      where position(lower(p_query) in lower(b.member_name)) > 0
      order by b.created_at desc, b.id limit 25 offset p_page * 25
    ) r;
    return result;
  elsif p_section = 'feedback' then
    select jsonb_build_object(
      'total', (select count(*) from public.hopalong_feedback),
      'rows', coalesce(jsonb_agg(to_jsonb(r) order by r."createdAt" desc, r.id), '[]'::jsonb)
    ) into result from (
      select id, name, email, topic, rating, message, created_at as "createdAt", reviewed_at as "reviewedAt"
      from public.hopalong_feedback order by created_at desc, id limit 25 offset p_page * 25
    ) r;
    return result;
  end if;
  raise exception 'Invalid admin section.';
end;
$$;

create function public.hopalong_admin_save_service(p_id text, p_name text, p_headline text, p_description text, p_summary text, p_features text[], p_price numeric, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.hopalong_is_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_price is null or p_price < 0 or p_price > 99999999.99 or p_price <> round(p_price, 2) or p_price::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception 'Enter a valid INR price with at most two decimal places.';
  end if;
  update public.hopalong_services set name = btrim(p_name), headline = btrim(p_headline),
    description = btrim(p_description), summary = btrim(p_summary), features = p_features,
    price = p_price, enabled = p_enabled, updated_at = now() where id = p_id;
  if not found then raise exception 'Service not found.'; end if;
  insert into public.hopalong_admin_audit(actor_id, action, target) values (auth.uid(), 'service.updated', p_id);
end;
$$;

create function public.hopalong_admin_save_content(p_values jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare entry record;
begin
  if not public.hopalong_is_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if jsonb_typeof(p_values) is distinct from 'object' or p_values = '{}'::jsonb then raise exception 'Enter website content.'; end if;
  for entry in select * from jsonb_each(p_values) loop
    if jsonb_typeof(entry.value) <> 'string' then raise exception 'Content must be plain text.'; end if;
    update public.hopalong_content set value = btrim(entry.value #>> '{}'), updated_at = now() where key = entry.key;
    if not found then raise exception 'Unknown content field.'; end if;
  end loop;
  insert into public.hopalong_admin_audit(actor_id, action, target) values (auth.uid(), 'content.updated', 'website');
end;
$$;

create function public.hopalong_admin_cancel_booking(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare owner_id uuid; passenger text;
begin
  if not public.hopalong_is_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  update public.hopalong_bookings set status = 'cancelled' where id = p_id and status = 'scheduled'
    returning user_id, member_name into owner_id, passenger;
  if not found then raise exception 'Saved booking not found. Refresh and try again.'; end if;
  insert into public.hopalong_notifications(user_id, message) values (owner_id, passenger || '''s journey request was cancelled by an administrator.');
  insert into public.hopalong_admin_audit(actor_id, action, target) values (auth.uid(), 'booking.cancelled', p_id::text);
end;
$$;

create function public.hopalong_admin_review_feedback(p_id uuid, p_reviewed boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.hopalong_is_admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  if p_reviewed is null then raise exception 'Choose a review status.'; end if;
  update public.hopalong_feedback set reviewed_at = case when p_reviewed then now() else null end,
    reviewed_by = case when p_reviewed then auth.uid() else null end where id = p_id;
  if not found then raise exception 'Feedback not found.'; end if;
  insert into public.hopalong_admin_audit(actor_id, action, target) values (auth.uid(), 'feedback.reviewed', p_id::text);
end;
$$;

-- Price changes affect new requests/service changes, not same-service edits.
create or replace function public.hopalong_save_booking(p_id uuid, p_service text, p_member uuid, p_pickup text, p_dropoff text, p_starts timestamptz, p_ends timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare member_record public.hopalong_members%rowtype; saved_id uuid; fixed_price numeric; service_enabled boolean;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into member_record from public.hopalong_members where id = p_member and user_id = auth.uid() for update;
  if not found then raise exception 'Member not found or not accessible.'; end if;
  select price, enabled into fixed_price, service_enabled from public.hopalong_services where id = p_service for share;
  if not found then raise exception 'Choose a valid service.'; end if;
  if not service_enabled and not exists(select 1 from public.hopalong_bookings where id = p_id and user_id = auth.uid() and service_id = p_service and status = 'scheduled') then
    raise exception 'This service is not accepting new requests.';
  end if;
  if (p_service = 'pet') <> (member_record.kind = 'pets') then raise exception 'Choose a matching family member or pet.'; end if;
  if p_starts is null or p_ends is null or not isfinite(p_starts) or not isfinite(p_ends) or p_starts <= now() then raise exception 'Choose a pickup time in the future.'; end if;
  if p_id is null then
    insert into public.hopalong_bookings(user_id, member_id, member_name, service_id, pickup, dropoff, starts_at, ends_at, price)
    values (auth.uid(), p_member, member_record.name, p_service, btrim(p_pickup), btrim(p_dropoff), p_starts, p_ends, fixed_price) returning id into saved_id;
  else
    update public.hopalong_bookings set member_id = p_member, member_name = member_record.name, service_id = p_service,
      pickup = btrim(p_pickup), dropoff = btrim(p_dropoff), starts_at = p_starts, ends_at = p_ends,
      price = case when service_id = p_service then price else fixed_price end
    where id = p_id and user_id = auth.uid() and status = 'scheduled' returning id into saved_id;
    if saved_id is null then raise exception 'Scheduled booking not found or not accessible. Refresh and try again.'; end if;
  end if;
  insert into public.hopalong_notifications(user_id, message) values (auth.uid(), member_record.name || '''s journey was saved.');
  return saved_id;
end;
$$;

revoke all on function public.hopalong_is_admin() from public, anon;
revoke all on function public.hopalong_catalog() from public;
revoke all on function public.hopalong_admin_dashboard(text, text, integer) from public, anon;
revoke all on function public.hopalong_admin_save_service(text, text, text, text, text, text[], numeric, boolean) from public, anon;
revoke all on function public.hopalong_admin_save_content(jsonb) from public, anon;
revoke all on function public.hopalong_admin_cancel_booking(uuid) from public, anon;
revoke all on function public.hopalong_admin_review_feedback(uuid, boolean) from public, anon;
grant execute on function public.hopalong_is_admin() to authenticated;
grant execute on function public.hopalong_catalog() to anon, authenticated;
grant execute on function public.hopalong_admin_dashboard(text, text, integer) to authenticated;
grant execute on function public.hopalong_admin_save_service(text, text, text, text, text, text[], numeric, boolean) to authenticated;
grant execute on function public.hopalong_admin_save_content(jsonb) to authenticated;
grant execute on function public.hopalong_admin_cancel_booking(uuid) to authenticated;
grant execute on function public.hopalong_admin_review_feedback(uuid, boolean) to authenticated;

commit;
