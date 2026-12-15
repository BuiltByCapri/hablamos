-- The tutor's lessons. The course itself lives in the app (lib/portuguese/
-- course.ts); the database keeps only which lessons she has finished, per
-- language, and the phrases she missed in each, so the next lesson can start
-- by going over them. Doing a lesson again replaces its row with the new try.
-- She can read her own rows. Every write goes through finish_course_lesson.

create table public.course_progress (
  student_id uuid not null references public.profiles (id) on delete cascade,
  language text not null check (language in ('es', 'pt')),
  lesson int not null check (lesson between 1 and 200),
  finished_at timestamptz not null default now(),
  missed jsonb not null default '[]'::jsonb check (jsonb_typeof(missed) = 'array'),
  primary key (student_id, language, lesson)
);

alter table public.course_progress enable row level security;

create policy course_progress_own on public.course_progress
  for select to authenticated
  using (student_id = (select auth.uid()));

revoke all on public.course_progress from anon, authenticated;
grant select on public.course_progress to authenticated;

create function public.finish_course_lesson(p_language text, p_lesson int, p_missed jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_language is null or p_language not in ('es', 'pt') then
    raise exception 'bad_language';
  end if;
  if p_lesson is null or p_lesson not between 1 and 200 then
    raise exception 'bad_lesson';
  end if;
  if jsonb_typeof(p_missed) is distinct from 'array' or jsonb_array_length(p_missed) > 20
     or exists (
       select 1 from jsonb_array_elements(p_missed) m
       where jsonb_typeof(m) <> 'string' or length(m #>> '{}') not between 1 and 200
     ) then
    raise exception 'bad_missed';
  end if;
  insert into public.course_progress (student_id, language, lesson, finished_at, missed)
  values (me, p_language, p_lesson, now(), p_missed)
  on conflict (student_id, language, lesson)
  do update set finished_at = excluded.finished_at, missed = excluded.missed;
end;
$$;

revoke execute on function public.finish_course_lesson(text, int, jsonb) from public, anon;
grant execute on function public.finish_course_lesson(text, int, jsonb) to authenticated;
