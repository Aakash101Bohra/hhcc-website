-- For an EXISTING HopAlong database. Run this in the Supabase SQL Editor.
-- New tariffs use INR 93.50 per USD (Frankfurter, 2026-12-28).
-- Per your selection, EXISTING booking amounts are labeled INR WITHOUT changing
-- their numbers. They are NOT converted. No booking or account is deleted.
begin;

alter table public.hopalong_bookings
  add column if not exists currency text not null default 'INR'
  constraint hopalong_currency_inr check (currency = 'INR');

create or replace function public.hopalong_dashboard()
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

create or replace function public.hopalong_save_booking(p_id uuid, p_service text, p_member uuid, p_pickup text, p_dropoff text, p_starts timestamptz, p_ends timestamptz)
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

create or replace function public.hopalong_add_feedback(p_name text, p_email text, p_topic text, p_rating integer, p_message text)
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

update public.hopalong_notifications
set message = replace(replace(message, ' No driver is dispatched.', ''), ' Email and live support are not connected.', '')
where message like '% No driver is dispatched.' or message like '% Email and live support are not connected.';

revoke all on function public.hopalong_dashboard() from public, anon;
revoke all on function public.hopalong_save_booking(uuid, text, uuid, text, text, timestamptz, timestamptz) from public, anon;
revoke all on function public.hopalong_add_feedback(text, text, text, integer, text) from public, anon;
grant execute on function public.hopalong_dashboard() to authenticated;
grant execute on function public.hopalong_save_booking(uuid, text, uuid, text, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.hopalong_add_feedback(text, text, text, integer, text) to authenticated;

commit;
