-- =====================================================================
-- 구글 독스 동기화 준비
--  1) 불참 사유: 예배·모임 둘 다 안 온 사람(X/X)도 적을 수 있게
--  2) 바뀐 주일 기록(docs_dirty_weeks): 출석·기도제목·내용이 바뀌면 그 주일을 표시
--  3) 주일 하나의 나눔지 데이터(docs_week_payload) — 서버(service_role)만
--  4) 연결 키(Vault) + 동기화 상태(docs_sync_state)
-- =====================================================================

-- 1) 불참 사유 ---------------------------------------------------------
-- 둘 다 false 인 줄은 '불참 사유만 있는 결석'으로 남길 수 있음
create or replace function public.set_attendance(p_member_id uuid, p_week date, p_worship boolean, p_meeting boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare w boolean := coalesce(p_worship, false); m boolean := coalesce(p_meeting, false);
begin
  perform private.assert_leader();
  if p_week is null or extract(dow from p_week) <> 0 then
    raise exception '주일(일요일) 날짜로 체크해 주세요.' using errcode = '22023';
  end if;
  if p_week < date '2027-01-03' then
    raise exception '출석은 2027년 1월 3일 주일부터 체크할 수 있어요.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.members where id = p_member_id) then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  if not w and not m then
    -- 사유가 적혀 있으면 결석 줄로 남기고, 없으면 지움
    delete from public.attendance where member_id = p_member_id and week_start = p_week and absence_reason is null;
    update public.attendance set worship = false, meeting = false, checked_by = private.current_member_id(), updated_at = now()
     where member_id = p_member_id and week_start = p_week;
    return;
  end if;
  insert into public.attendance (member_id, week_start, worship, meeting, checked_by)
  values (p_member_id, p_week, w, m, private.current_member_id())
  on conflict (member_id, week_start) do update
    set worship = excluded.worship, meeting = excluded.meeting, checked_by = excluded.checked_by, updated_at = now(),
        absence_reason = case when excluded.worship and excluded.meeting then null else public.attendance.absence_reason end;
end $$;

create or replace function public.set_absence_reason(p_member_id uuid, p_week date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := nullif(btrim(coalesce(p_reason, '')), ''); r public.attendance;
begin
  perform private.assert_leader();
  if p_week is null or extract(dow from p_week) <> 0 or p_week < date '2027-01-03' then
    raise exception '2027년 1월 3일부터 주일 날짜로 적어 주세요.' using errcode = '22023';
  end if;
  if v is not null and char_length(v) > 30 then
    raise exception '불참 사유는 30자까지 적을 수 있어요.' using errcode = '22023';
  end if;
  select * into r from public.attendance where member_id = p_member_id and week_start = p_week;
  if found and r.worship and r.meeting then
    raise exception '예배·모임 모두 온 사람은 불참 사유가 없어요.' using errcode = '22023';
  end if;
  if not found then
    if v is null then return; end if;
    if not exists (select 1 from public.members where id = p_member_id) then
      raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
    end if;
    insert into public.attendance (member_id, week_start, worship, meeting, absence_reason, checked_by)
    values (p_member_id, p_week, false, false, v, private.current_member_id());
    return;
  end if;
  if v is null and not r.worship and not r.meeting then
    delete from public.attendance where member_id = p_member_id and week_start = p_week;
    return;
  end if;
  update public.attendance set absence_reason = v, updated_at = now() where member_id = p_member_id and week_start = p_week;
end $$;

-- 2) 바뀐 주일 ---------------------------------------------------------
create table public.docs_dirty_weeks (
  week_start date primary key,
  changed_at timestamptz not null default now()
);
alter table public.docs_dirty_weeks enable row level security; -- 정책 없음: 앱에서는 못 봄(서버만)

create function private.mark_docs_dirty() returns trigger
language plpgsql security definer set search_path = '' as $$
declare w date := case when tg_op = 'DELETE' then old.week_start else new.week_start end;
begin
  if w >= date '2027-01-03' then
    insert into public.docs_dirty_weeks (week_start, changed_at) values (w, now())
    on conflict (week_start) do update set changed_at = now();
  end if;
  if tg_op = 'UPDATE' and old.week_start <> new.week_start and old.week_start >= date '2027-01-03' then
    insert into public.docs_dirty_weeks (week_start, changed_at) values (old.week_start, now())
    on conflict (week_start) do update set changed_at = now();
  end if;
  return null;
end $$;

create trigger attendance_docs_dirty after insert or update or delete on public.attendance
  for each row execute function private.mark_docs_dirty();
create trigger prayer_requests_docs_dirty after insert or update or delete on public.prayer_requests
  for each row execute function private.mark_docs_dirty();
create trigger meeting_notes_docs_dirty after insert or update or delete on public.meeting_notes
  for each row execute function private.mark_docs_dirty();

-- 3) 주일 하나의 나눔지 데이터 ----------------------------------------------
-- 사랑방은 그 주일에 맞는 편성(그 주 안에 시작했고 끝나지 않은 것 중 최근)
create function public.docs_week_payload(p_week date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term uuid;
  v_checked boolean;
  v_groups jsonb;
begin
  select id into v_term from public.sarangbang_terms
   where start_date <= p_week + 6 and (end_date is null or end_date >= p_week)
   order by start_date desc limit 1;
  if v_term is null then
    select id into v_term from public.sarangbang_terms where is_current limit 1;
  end if;
  v_checked := exists (select 1 from public.attendance where week_start = p_week);

  select coalesce(jsonb_agg(g.obj order by g.sort_order, g.leader_name), '[]'::jsonb) into v_groups
  from (
    select s.sort_order, l.display_name as leader_name,
      jsonb_build_object(
        'leader', l.display_name,
        'members', (
          select coalesce(jsonb_agg(jsonb_build_object(
                   'name', m.display_name,
                   'label', m.display_name || coalesce('(' || (extract(year from m.birthday)::int - 1950) || ')', ''),
                   'att', case when not v_checked then '/'
                               else (case when coalesce(a.worship, false) then 'O' else 'X' end) || '/' ||
                                    (case when coalesce(a.meeting, false) then 'O' else 'X' end) end,
                   'reason', coalesce(a.absence_reason, ''),
                   'prayer', coalesce(p.content, '')
                 ) order by (m.id <> s.leader_id), m.birthday nulls last, m.display_name), '[]'::jsonb)
          from public.members m
          left join public.attendance a on a.member_id = m.id and a.week_start = p_week
          left join public.prayer_requests p on p.member_id = m.id and p.week_start = p_week
          where m.active and (m.id = s.leader_id or m.id in (
            select sm.member_id from public.sarangbang_members sm where sm.sarangbang_id = s.id))
        )
      ) as obj
    from public.sarangbangs s
    join public.members l on l.id = s.leader_id
    where s.term_id = v_term
  ) g;

  return jsonb_build_object(
    'week', p_week,
    'dateLabel', to_char(p_week, 'YY.MM.DD'),
    'year', extract(year from p_week)::int,
    'month', extract(month from p_week)::int,
    'checked', v_checked,
    'shepherd', (select display_name from public.members where active and leader_title = '목자' order by created_at limit 1),
    'content', coalesce((select content from public.meeting_notes where week_start = p_week), ''),
    'groups', v_groups
  );
end $$;
revoke all on function public.docs_week_payload(date) from public, anon, authenticated;
grant execute on function public.docs_week_payload(date) to service_role;

-- 4) 연결 키 + 상태 ------------------------------------------------------
create table public.docs_sync_state (
  id int primary key default 1 check (id = 1),
  last_pull_at timestamptz,
  last_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz
);
insert into public.docs_sync_state (id) values (1);
alter table public.docs_sync_state enable row level security;
create policy docs_sync_state_select_leader on public.docs_sync_state for select to authenticated
  using ((select private.is_leader()));

-- 연결 키는 DB 안에서 만들어 Vault에 보관 (저장소·대화에 남지 않음)
select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'docs_sync_key', '구글 Apps Script 연결 키');

-- 목자만 키를 볼 수 있음 (Apps Script 설정에 붙여 넣기용)
create function public.admin_docs_sync_key() returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  if not exists (select 1 from public.members where id = private.current_member_id() and leader_title = '목자') then
    raise exception '목자만 볼 수 있어요.' using errcode = '42501';
  end if;
  return (select decrypted_secret from vault.decrypted_secrets where name = 'docs_sync_key');
end $$;
revoke all on function public.admin_docs_sync_key() from public, anon;
grant execute on function public.admin_docs_sync_key() to authenticated;

-- 키 확인 (서버만)
create function public.docs_check_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_key, '') <> '' and p_key = (select decrypted_secret from vault.decrypted_secrets where name = 'docs_sync_key');
$$;
revoke all on function public.docs_check_key(text) from public, anon, authenticated;
grant execute on function public.docs_check_key(text) to service_role;
