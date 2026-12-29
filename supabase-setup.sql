-- Run once in your Supabase project's SQL Editor. All changes are transactional.
-- Existing unrelated tables and policies are left untouched.
begin;

create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions;

create table public.hopalong_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('family', 'pets')),
  name text not null check (length(btrim(name)) between 1 and 80),
  detail text not null,
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  constraint hopalong_member_detail check (
    (kind = 'family' and detail in ('Child', 'Parent', 'Partner', 'Sibling', 'Other family'))
    or (kind = 'pets' and detail in ('Dog', 'Cat', 'Bird', 'Other pet'))
  )
);

create table public.hopalong_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid references public.hopalong_members(id) on delete set null,
  member_name text not null,
  service_id text not null check (service_id in ('school', 'family', 'pet')),
  pickup text not null check (length(btrim(pickup)) between 1 and 180),
  dropoff text not null check (length(btrim(dropoff)) between 1 and 180),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(10,2) not null check (price >= 0),
  currency text not null default 'INR' constraint hopalong_currency_inr check (currency = 'INR'),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint hopalong_distinct_addresses check (lower(btrim(pickup)) <> lower(btrim(dropoff))),
  constraint hopalong_ordered_times check (ends_at > starts_at and ends_at - starts_at < interval '24 hours'),
  constraint hopalong_no_overlap exclude using gist (
    member_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'scheduled')
);

create table public.hopalong_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  email text not null check (length(email) between 3 and 120 and position('@' in email) > 1),
  topic text not null check (topic in ('General feedback', 'Booking help', 'Payment help', 'Service idea')),
  rating integer not null check (rating between 1 and 5),
  message text not null check (length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.hopalong_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

create index on public.hopalong_members(user_id);
create index on public.hopalong_bookings(user_id);
create index on public.hopalong_feedback(user_id);
create index on public.hopalong_notifications(user_id, created_at desc);

alter table public.hopalong_members enable row level security;
alter table public.hopalong_bookings enable row level security;
alter table public.hopalong_feedback enable row level security;
alter table public.hopalong_notifications enable row level security;

create policy "Read own members" on public.hopalong_members for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own bookings" on public.hopalong_bookings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own feedback" on public.hopalong_feedback for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own notifications" on public.hopalong_notifications for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.hopalong_members, public.hopalong_bookings, public.hopalong_feedback, public.hopalong_notifications from anon, authenticated;
grant select on public.hopalong_members, public.hopalong_bookings, public.hopalong_feedback, public.hopalong_notifications to authenticated;

create function public.hopalong_dashboard()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  return jsonb_build_object(
    'version', 1,
    'currency', 'INR',
    'pricingVersion', 2,
    'profile', jsonb_build_object(
      'name', coalesce(nullif(btrim(auth.jwt()->'user_metadata'->>'name'), ''), split_part(auth.jwt()->>'email', '@', 1)),
      'email', auth.jwt()->>'email'
    ),
    'family', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'detail', detail, 'notes', notes) order by created_at) from public.hopalong_members where kind = 'family'), '[]'::jsonb),
    'pets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'detail', detail, 'notes', notes) order by created_at) from public.hopalong_members where kind = 'pets'), '[]'::jsonb),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'serviceId', service_id, 'memberId', coalesce(member_id::text, ''), 'memberName', member_name,
      'pickup', pickup, 'dropoff', dropoff, 'startsAt', starts_at, 'endsAt', ends_at, 'price', price, 'currency', currency, 'status', status
    ) order by starts_at) from public.hopalong_bookings), '[]'::jsonb),
    'payments', '[]'::jsonb,
    'feedback', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'email', email, 'topic', topic, 'rating', rating, 'message', message, 'createdAt', created_at
    ) order by created_at desc) from public.hopalong_feedback), '[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'message', message, 'createdAt', created_at) order by created_at desc)
      from (select * from public.hopalong_notifications order by created_at desc limit 50) recent), '[]'::jsonb)
  );
end;
$$;

-- Mutations use narrowly scoped RPCs so customers cannot set owners, prices,
-- completion states, or payment statuses directly through the REST API.
create function public.hopalong_save_member(p_id uuid, p_kind text, p_name text, p_detail text, p_notes text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if p_id is null then
    insert into public.hopalong_members(user_id, kind, name, detail, notes)
    values (auth.uid(), p_kind, btrim(p_name), p_detail, btrim(p_notes)) returning id into saved_id;
  else
    update public.hopalong_members set name = btrim(p_name), detail = p_detail, notes = btrim(p_notes)
    where id = p_id and user_id = auth.uid() and kind = p_kind returning id into saved_id;
    if saved_id is null then raise exception 'Member not found or not accessible. Refresh and try again.'; end if;
    update public.hopalong_bookings set member_name = btrim(p_name)
    where member_id = saved_id and user_id = auth.uid() and status = 'scheduled';
  end if;
  insert into public.hopalong_notifications(user_id, message) values (auth.uid(), btrim(p_name) || '''s details were saved.');
  return saved_id;
end;
$$;

create function public.hopalong_remove_member(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare member_name text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select name into member_name from public.hopalong_members where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Member not found or not accessible. Refresh and try again.'; end if;
  if exists (select 1 from public.hopalong_bookings where member_id = p_id and status = 'scheduled') then
    raise exception 'Cancel the member''s scheduled journeys before removing them.';
  end if;
  delete from public.hopalong_members where id = p_id and user_id = auth.uid();
  insert into public.hopalong_notifications(user_id, message) values (auth.uid(), member_name || '''s profile was removed.');
end;
$$;

create function public.hopalong_save_booking(p_id uuid, p_service text, p_member uuid, p_pickup text, p_dropoff text, p_starts timestamptz, p_ends timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member_record public.hopalong_members%rowtype;
  saved_id uuid;
  fixed_price numeric;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into member_record from public.hopalong_members where id = p_member and user_id = auth.uid() for update;
  if not found then raise exception 'Member not found or not accessible.'; end if;
  if p_service is null or p_service not in ('school', 'family', 'pet') then raise exception 'Choose a valid service.'; end if;
  if (p_service = 'pet') <> (member_record.kind = 'pets') then raise exception 'Choose a matching family member or pet.'; end if;
  if p_starts is null or p_ends is null or not isfinite(p_starts) or not isfinite(p_ends) or p_starts <= now() then
    raise exception 'Choose a pickup time in the future.';
  end if;
  fixed_price := case p_service when 'school' then 1683 when 'family' then 2244 when 'pet' then 1402.50 end;
  if p_id is null then
    insert into public.hopalong_bookings(user_id, member_id, member_name, service_id, pickup, dropoff, starts_at, ends_at, price)
    values (auth.uid(), p_member, member_record.name, p_service, btrim(p_pickup), btrim(p_dropoff), p_starts, p_ends, fixed_price)
    returning id into saved_id;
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

create function public.hopalong_cancel_booking(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare passenger text;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  update public.hopalong_bookings set status = 'cancelled'
  where id = p_id and user_id = auth.uid() and status = 'scheduled' returning member_name into passenger;
  if not found then raise exception 'Scheduled booking not found or not accessible. Refresh and try again.'; end if;
  insert into public.hopalong_notifications(user_id, message) values (auth.uid(), passenger || '''s journey was cancelled.');
end;
$$;

create function public.hopalong_add_feedback(p_name text, p_email text, p_topic text, p_rating integer, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_id uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in to save feedback.'; end if;
  insert into public.hopalong_feedback(user_id, name, email, topic, rating, message)
  values (auth.uid(), btrim(p_name), btrim(p_email), p_topic, p_rating, btrim(p_message)) returning id into saved_id;
  insert into public.hopalong_notifications(user_id, message) values (auth.uid(), 'Thank you! Your feedback has been saved.');
  return saved_id;
end;
$$;

revoke all on function public.hopalong_dashboard() from public, anon;
revoke all on function public.hopalong_save_member(uuid, text, text, text, text) from public, anon;
revoke all on function public.hopalong_remove_member(uuid) from public, anon;
revoke all on function public.hopalong_save_booking(uuid, text, uuid, text, text, timestamptz, timestamptz) from public, anon;
revoke all on function public.hopalong_cancel_booking(uuid) from public, anon;
revoke all on function public.hopalong_add_feedback(text, text, text, integer, text) from public, anon;
grant execute on function public.hopalong_dashboard() to authenticated;
grant execute on function public.hopalong_save_member(uuid, text, text, text, text) to authenticated;
grant execute on function public.hopalong_remove_member(uuid) to authenticated;
grant execute on function public.hopalong_save_booking(uuid, text, uuid, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.hopalong_cancel_booking(uuid) to authenticated;
grant execute on function public.hopalong_add_feedback(text, text, text, integer, text) to authenticated;

commit;
