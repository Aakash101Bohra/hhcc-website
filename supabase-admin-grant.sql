-- Replace YOUR_CONFIRMED_EMAIL_HERE with your own registered, confirmed email.
-- Run only in the Supabase SQL Editor, after supabase-admin-setup.sql.
-- This does not create an account or set a password.
do $$
declare chosen_user uuid;
begin
  select id into chosen_user from auth.users
  where lower(email) = lower('YOUR_CONFIRMED_EMAIL_HERE')
    and email_confirmed_at is not null and deleted_at is null
    and (banned_until is null or banned_until <= now());
  if chosen_user is null then
    raise exception 'Create and confirm this email account first, then replace the email placeholder in this script.';
  end if;
  insert into public.hopalong_admins(user_id) values (chosen_user) on conflict (user_id) do nothing;
end;
$$;
