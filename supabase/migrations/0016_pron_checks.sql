-- Pronunciation checks per student per day, kept beside the voice's
-- characters so one account cannot use up the free hours for everyone.
-- Server only: reached through the admin client.

alter table public.voice_usage add column checks int not null default 0 check (checks >= 0);

create function public.add_pron_check(p_user uuid, p_day date)
returns int
language sql
security definer
set search_path = ''
as $$
  insert into public.voice_usage (user_id, day, checks)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set checks = public.voice_usage.checks + 1
  returning checks;
$$;

revoke execute on function public.add_pron_check(uuid, date) from public, anon, authenticated;
grant execute on function public.add_pron_check(uuid, date) to service_role;
