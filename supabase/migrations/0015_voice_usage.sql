-- How many characters each student has sent to the cloud voice today, so one
-- account cannot use up the month's free allowance for everyone.
-- Server only: reached through the admin client. Students cannot read it.

create table public.voice_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  chars   int not null default 0 check (chars >= 0),
  primary key (user_id, day)
);

alter table public.voice_usage enable row level security;
revoke all on table public.voice_usage from public, anon, authenticated;

-- Counted before the sentence is spoken, in one statement, so two requests at
-- once cannot both slip under the cap.
create function public.add_voice_chars(p_user uuid, p_day date, p_chars int)
returns int
language sql
security definer
set search_path = ''
as $$
  insert into public.voice_usage (user_id, day, chars)
  values (p_user, p_day, p_chars)
  on conflict (user_id, day) do update set chars = public.voice_usage.chars + excluded.chars
  returning chars;
$$;

revoke execute on function public.add_voice_chars(uuid, date, int) from public, anon, authenticated;
grant execute on function public.add_voice_chars(uuid, date, int) to service_role;
