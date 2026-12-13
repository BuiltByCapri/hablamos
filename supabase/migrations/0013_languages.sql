-- More than one language per student.
--
-- A student studies one language at a time (profiles.language) and keeps the
-- material of each. Topics, items, lessons and uploads say which language they
-- are in; everything that existed before this file is Spanish. An item always
-- has its topic's language, set by trigger, so no write path can mix them.
--
-- What a tutor sends is in the language of the link, never in whatever the
-- student has switched to: a Spanish lesson stays Spanish while the student is
-- studying Portuguese.
--
-- Additive: code deployed before this file keeps working unchanged.

alter table public.profiles add constraint profiles_language_check check (language in ('es', 'pt'));

alter table public.tutor_links add column language text not null default 'es' check (language in ('es', 'pt'));
alter table public.topics add column language text not null default 'es' check (language in ('es', 'pt'));
alter table public.lessons add column language text not null default 'es' check (language in ('es', 'pt'));
alter table public.items add column language text not null default 'es' check (language in ('es', 'pt'));
alter table public.uploads add column language text not null default 'es' check (language in ('es', 'pt'));
-- From here on the trigger below fills it in when the caller doesn't say.
alter table public.uploads alter column language drop default;

-- What a letter is headed, for sets and lessons that come with the app.
alter table public.lessons add column title text;

-- "Colors" may exist once per language.
drop index public.topics_student_name_live;
create unique index topics_student_name_live
  on public.topics (student_id, language, lower(name))
  where merged_into is null;

-- ---------------------------------------------------------------- guards

-- An item takes its topic's language and can never move to a topic in another.
create function public.items_language()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  topic_language text;
begin
  select t.language into topic_language from public.topics t where t.id = new.topic_id;
  if tg_op = 'UPDATE' and topic_language is distinct from old.language then
    raise exception 'topic_not_found';
  end if;
  new.language := coalesce(topic_language, new.language);
  return new;
end;
$$;

create trigger items_set_language before insert or update of topic_id, language on public.items
  for each row execute function public.items_language();

-- A topic keeps its language, and merges only into one in the same language.
create function public.topics_language_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.language is distinct from old.language then
    raise exception 'language cannot be changed';
  end if;
  if new.merged_into is not null and new.merged_into is distinct from old.merged_into
     and not exists (select 1 from public.topics t where t.id = new.merged_into and t.language = new.language) then
    raise exception 'topic_not_found';
  end if;
  return new;
end;
$$;

create trigger topics_keep_language before update on public.topics
  for each row execute function public.topics_language_guard();

-- The language an upload by this person for this student is in, when the
-- upload doesn't say.
create function public.upload_language(p_student uuid, p_uploader uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_student = p_uploader
    then (select p.language from public.profiles p where p.id = p_student)
    else (select l.language from public.tutor_links l
          where l.student_id = p_student and l.tutor_id = p_uploader and l.status = 'active' limit 1)
  end;
$$;

revoke execute on function public.upload_language(uuid, uuid) from public, anon, authenticated;

create function public.uploads_set_language()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.language := old.language;
  elsif new.student_id = new.uploader_id and new.language is not null then
    -- A student's own material was read in the language they said. They may
    -- have switched since, so the profile is not asked again.
    null;
  else
    new.language := coalesce(public.upload_language(new.student_id, new.uploader_id), new.language);
  end if;
  return new;
end;
$$;

create trigger uploads_language before insert or update on public.uploads
  for each row execute function public.uploads_set_language();

-- As in 0001, plus language: nobody signed in changes it on a link.
create or replace function public.tutor_links_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.tutor_id is distinct from old.tutor_id
       or new.student_id is distinct from old.student_id
       or new.invite_email is distinct from old.invite_email
       or new.invite_token is distinct from old.invite_token
       or new.created_at is distinct from old.created_at
       or new.language is distinct from old.language
       or (new.status is distinct from old.status and new.status <> 'ended') then
      raise exception 'a link can only be ended';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------- publishing

-- As in 0006, in one language: an id must be a topic in p_language, and a name
-- finds or creates the topic of that name in it. update_item and restore_item
-- call this with five arguments and an id, where the items trigger above
-- decides instead.
drop function public.publish_resolve_topic(uuid, uuid, text, uuid, text);
create function public.publish_resolve_topic(
  p_student uuid,
  p_topic uuid,
  p_new_name text,
  p_actor uuid,
  p_actor_name text,
  p_language text default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  current_id uuid := p_topic;
  next_id uuid;
  found_id uuid;
  clean text := btrim(coalesce(p_new_name, ''));
begin
  if p_topic is not null then
    for i in 1..20 loop
      select t.merged_into into next_id
      from public.topics t
      where t.id = current_id and t.student_id = p_student and (p_language is null or t.language = p_language);
      if not found then
        raise exception 'topic_not_found';
      end if;
      if next_id is null then
        return current_id;
      end if;
      current_id := next_id;
    end loop;
    raise exception 'topic_not_found';
  end if;

  if clean = '' then
    raise exception 'topic_required';
  end if;
  select t.id into found_id
  from public.topics t
  where t.student_id = p_student and t.language = coalesce(p_language, 'es')
    and lower(t.name) = lower(clean) and t.merged_into is null;
  if found then
    return found_id;
  end if;
  insert into public.topics (student_id, name, language) values (p_student, clean, coalesce(p_language, 'es'))
  returning id into found_id;
  insert into public.change_log (student_id, entity, entity_id, actor_id, actor_name, action, before, after)
  values (p_student, 'topic', found_id, p_actor, p_actor_name, 'create', null, jsonb_build_object('name', clean));
  return found_id;
end;
$$;

revoke execute on function public.publish_resolve_topic(uuid, uuid, text, uuid, text, text) from public, anon, authenticated;

-- As in 0006, in one language, and optionally under an import key: an item
-- whose key the student already has is left alone and null comes back.
drop function public.publish_insert_item(uuid, jsonb, uuid, text, uuid, text);
create function public.publish_insert_item(
  p_student uuid,
  p_item jsonb,
  p_lesson uuid,
  p_role text,
  p_actor uuid,
  p_actor_name text,
  p_language text,
  p_import_key text default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  topic uuid;
  item_id uuid;
  clean_text text := btrim(coalesce(p_item ->> 'text', ''));
  clean_meaning text := btrim(coalesce(p_item ->> 'meaning', ''));
  nullable_example text := nullif(btrim(coalesce(p_item ->> 'example', '')), '');
  nullable_explanation text := nullif(btrim(coalesce(p_item ->> 'explanation', '')), '');
begin
  if clean_text = '' or clean_meaning = '' then
    raise exception 'bad_item';
  end if;
  if p_import_key is not null and exists (
    select 1 from public.items i where i.student_id = p_student and i.import_key = p_import_key
  ) then
    return null;
  end if;
  topic := public.publish_resolve_topic(
    p_student,
    nullif(p_item ->> 'topicId', '')::uuid,
    p_item ->> 'newName',
    p_actor,
    p_actor_name,
    p_language
  );
  insert into public.items (
    student_id, topic_id, kind, text, meaning, example, explanation,
    created_by, created_by_name, created_by_role, lesson_id, import_key
  ) values (
    p_student, topic, p_item ->> 'kind', clean_text, clean_meaning, nullable_example,
    case when p_item ->> 'kind' = 'grammar' then nullable_explanation else null end,
    p_actor, p_actor_name, p_role, p_lesson, p_import_key
  ) returning id into item_id;
  insert into public.change_log (student_id, entity, entity_id, actor_id, actor_name, action, before, after)
  select p_student, 'item', i.id, p_actor, p_actor_name, 'create', null, to_jsonb(i) - 'student_id'
  from public.items i where i.id = item_id;
  return item_id;
end;
$$;

revoke execute on function public.publish_insert_item(uuid, jsonb, uuid, text, uuid, text, text, text) from public, anon, authenticated;

-- As in 0006, with the lesson and its items in the upload's language.
-- Publishes the caller's own draft upload as a lesson with these (edited)
-- items. A student publishes to themselves; a tutor needs an active link at
-- this moment. The draft-to-published update must hit exactly one row, so two
-- calls with the same upload cannot both go through.
create or replace function public.publish_upload(p_upload uuid, p_items jsonb, p_lesson_date date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  up public.uploads%rowtype;
  who text;
  my_name text;
  new_lesson uuid;
  item jsonb;
  count_items int := 0;
  claimed int;
  tz text;
  quiet_from int;
  quiet_to int;
  local_now timestamp;
  local_hour int;
  quiet boolean;
  local_end timestamp;
  send_at timestamptz;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'no_items';
  end if;

  select * into up from public.uploads u where u.id = p_upload and u.uploader_id = me for update;
  if not found then
    raise exception 'upload_not_found';
  end if;

  if up.student_id = me then
    who := 'student';
  elsif (select public.is_linked_tutor(up.student_id)) then
    who := 'tutor';
  else
    raise exception 'forbidden';
  end if;

  update public.uploads set status = 'published' where id = p_upload and status = 'draft';
  get diagnostics claimed = row_count;
  if claimed <> 1 then
    raise exception 'already_published';
  end if;

  select coalesce(nullif(btrim(p.display_name), ''), p.email) into my_name from public.profiles p where p.id = me;

  -- The student's own clock decides the lesson date and when a notice may go
  -- out. Nothing here comes from the caller, and an unreadable profile or an
  -- unknown time zone raises rather than defaulting to now.
  select coalesce(p.timezone, 'America/New_York'), coalesce(p.quiet_start, 21), coalesce(p.quiet_end, 8)
  into tz, quiet_from, quiet_to
  from public.profiles p where p.id = up.student_id;
  if not found then
    raise exception 'student_profile_unreadable';
  end if;
  local_now := now() at time zone tz;
  local_hour := extract(hour from local_now)::int;
  quiet := quiet_from <> quiet_to and (
    case when quiet_from < quiet_to
      then local_hour >= quiet_from and local_hour < quiet_to
      else local_hour >= quiet_from or local_hour < quiet_to
    end);
  send_at := now();
  if quiet then
    local_end := date_trunc('day', local_now) + make_interval(hours => quiet_to);
    if local_end <= local_now then
      local_end := local_end + interval '1 day';
    end if;
    send_at := local_end at time zone tz;
  end if;

  insert into public.lessons (student_id, tutor_id, published_by, publisher_name, published_at, lesson_date, source, language)
  values (
    up.student_id,
    case when who = 'tutor' then me else null end,
    me,
    my_name,
    now(),
    coalesce(p_lesson_date, local_now::date),
    who,
    up.language
  ) returning id into new_lesson;
  insert into public.change_log (student_id, entity, entity_id, actor_id, actor_name, action, before, after)
  values (up.student_id, 'lesson', new_lesson, me, my_name, 'create', null,
          jsonb_build_object('source', who, 'upload_id', p_upload));

  for item in select value from jsonb_array_elements(p_items) loop
    perform public.publish_insert_item(up.student_id, item, new_lesson, who, me, my_name, up.language);
    count_items := count_items + 1;
  end loop;

  update public.uploads set lesson_id = new_lesson where id = p_upload;

  if who = 'tutor' then
    insert into public.notifications (student_id, kind, dedupe_key, payload, send_after)
    values (
      up.student_id,
      'publish',
      'publish:' || new_lesson,
      jsonb_build_object('lessonId', new_lesson, 'itemCount', count_items, 'tutorName', my_name),
      send_at
    );
  end if;

  return jsonb_build_object('lessonId', new_lesson, 'itemCount', count_items);
end;
$$;


-- As in 0006, in the language the page was in, or the one being studied.
drop function public.add_item(jsonb);
create function public.add_item(p_item jsonb, p_language text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_name text;
  my_language text;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_language is not null and p_language not in ('es', 'pt') then
    raise exception 'bad_language';
  end if;
  select coalesce(nullif(btrim(p.display_name), ''), p.email), coalesce(p_language, p.language) into my_name, my_language
  from public.profiles p where p.id = me;
  return public.publish_insert_item(me, p_item, null, 'student', me, my_name, my_language);
end;
$$;

revoke execute on function public.add_item(jsonb, text) from public, anon;
grant execute on function public.add_item(jsonb, text) to authenticated;

-- Adds sets that come with the app to the caller's own material, each as one
-- titled letter: starter sets, the words of a listening lesson, the
-- corrections from a call. p_sets is [{key, title, items: [{kind, text,
-- meaning, example, explanation, newName}]}]. The first set is the newest
-- letter. Keys make it safe to repeat: a set's letter is found by its key, and
-- an item already added under it, even one since removed, is not added again.
create function public.add_sets(p_language text, p_sets jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  my_name text;
  tz text;
  one jsonb;
  item jsonb;
  set_key text;
  lesson uuid;
  position int := 0;
  added int := 0;
  total int := 0;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_language is null or p_language not in ('es', 'pt') then
    raise exception 'bad_language';
  end if;
  if jsonb_typeof(p_sets) is distinct from 'array' then
    raise exception 'no_items';
  end if;
  -- One at a time per student, so a double tap cannot add a set twice.
  select coalesce(nullif(btrim(p.display_name), ''), p.email), p.timezone into my_name, tz
  from public.profiles p where p.id = me for update;

  for one in select value from jsonb_array_elements(p_sets) loop
    set_key := btrim(coalesce(one ->> 'key', ''));
    if set_key = '' or length(set_key) > 100 or jsonb_typeof(one -> 'items') is distinct from 'array'
       or jsonb_array_length(one -> 'items') = 0 then
      raise exception 'bad_item';
    end if;
    total := total + jsonb_array_length(one -> 'items');
    if total > 1000 then
      raise exception 'too_many_items';
    end if;
    set_key := p_language || ':' || set_key;

    select l.id into lesson from public.lessons l where l.student_id = me and l.import_key = set_key;
    if not found then
      insert into public.lessons (student_id, published_by, publisher_name, published_at, lesson_date, source, import_key, language, title)
      values (me, me, my_name, now() - make_interval(secs => position), (now() at time zone tz)::date, 'import', set_key, p_language,
              nullif(btrim(coalesce(one ->> 'title', '')), ''))
      returning id into lesson;
      insert into public.change_log (student_id, entity, entity_id, actor_id, actor_name, action, before, after)
      values (me, 'lesson', lesson, me, my_name, 'create', null, jsonb_build_object('source', 'import', 'import_key', set_key));
    end if;
    position := position + 1;

    for item in select value from jsonb_array_elements(one -> 'items') loop
      if public.publish_insert_item(me, item - 'topicId', lesson, 'student', me, my_name, p_language,
                                    set_key || ':' || btrim(coalesce(item ->> 'text', ''))) is not null then
        added := added + 1;
      end if;
    end loop;
  end loop;
  return added;
end;
$$;

revoke execute on function public.add_sets(text, jsonb) from public, anon;
grant execute on function public.add_sets(text, jsonb) to authenticated;

-- ---------------------------------------------------------------- sessions

-- As in 0010, but each spoken turn moves spoke_at, so a long call is activity
-- all the way through instead of going idle ten minutes after its first line.
create or replace function public.mark_spoke(p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  s public.sessions%rowtype;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  select * into s from public.sessions where id = p_session and student_id = me for update;
  if not found then
    raise exception 'session_not_found';
  end if;
  if s.ended_at is not null or now() - public.session_last_activity(s.id) >= interval '10 minutes' then
    raise exception 'session_finished';
  end if;
  if s.mode <> 'voice' then
    raise exception 'bad_mode';
  end if;
  update public.sessions set spoke_at = now() where id = s.id;
end;
$$;
