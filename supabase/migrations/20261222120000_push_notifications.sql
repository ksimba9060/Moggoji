-- =====================================================================
-- 푸시 알림
--  - push_subscriptions: 기기별 알림 구독 (본인만 저장/삭제, RPC로만)
--  - 비밀값(VAPID 개인 키, 예약 실행용 비밀번호)은 Supabase Vault에만 저장 — 코드·저장소에 없음
--    · 예약 실행 비밀번호: 이 마이그레이션이 DB 안에서 무작위로 만듦
--    · VAPID 키: push-notify 함수가 처음 실행될 때 만들어 저장 (공개 키만 앱이 읽음)
--  - push_due(): 알림 보낼 대상 계산 (서버 함수 전용)
-- =====================================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_member_idx on public.push_subscriptions(member_id);
alter table public.push_subscriptions enable row level security;
-- 직접 읽기/쓰기 없음 (정책 없음 = 전부 막힘). 아래 함수로만.

-- 같은 알림 두 번 안 보내기
create table private.push_log (
  key text primary key,
  sent_at timestamptz not null default now()
);

-- 예약 실행용 비밀번호 (DB 안에서 생성, 화면에 나오지 않음)
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_cron_secret', '푸시 알림 예약 실행 확인용');

-- ---------------------------------------------------------------------
-- 앱(로그인한 목원)용
-- ---------------------------------------------------------------------
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := private.current_member_id();
begin
  if v_id is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;
  if coalesce(p_endpoint, '') !~ '^https://' then
    raise exception '알림 주소가 올바르지 않아요.' using errcode = '22023';
  end if;
  -- 같은 기기가 다른 계정으로 쓰였으면 지금 계정으로 옮김
  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (member_id, endpoint, p256dh, auth)
  values (v_id, p_endpoint, p_p256dh, p_auth);
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions
   where endpoint = p_endpoint and member_id = private.current_member_id();
end $$;

-- 공개 키 (비밀 아님)
create function public.push_public_key() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public' limit 1
$$;

revoke all on function public.save_push_subscription(text, text, text), public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text), public.delete_push_subscription(text) to authenticated;
revoke all on function public.push_public_key() from public, anon;
grant execute on function public.push_public_key() to authenticated;

-- ---------------------------------------------------------------------
-- push-notify 함수(서비스 키) 전용
-- ---------------------------------------------------------------------
create function public.push_service_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret' limit 1),
    'vapid_public', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public' limit 1),
    'vapid_private', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private' limit 1)
  )
$$;

-- VAPID 키 저장 (이미 있으면 그대로)
create function public.push_store_vapid(p_public text, p_private text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from vault.secrets where name = 'vapid_private') then
    return;
  end if;
  perform vault.create_secret(p_public, 'vapid_public', '푸시 알림 공개 키');
  perform vault.create_secret(p_private, 'vapid_private', '푸시 알림 개인 키');
end $$;

-- 이름 (기수)
create function private.label(p_name text, p_birthday date) returns text
language sql immutable set search_path = '' as $$
  select case when p_birthday is null then p_name
              else p_name || ' (' || (extract(year from p_birthday)::int - 1950) || ')' end
$$;

-- 올해(또는 그 해)의 생일 날짜 (2/29 생은 평년에 2/28)
create function private.birthday_in(p_birthday date, p_year int) returns date
language sql immutable set search_path = '' as $$
  select case
    when extract(month from p_birthday) = 2 and extract(day from p_birthday) = 29
         and not (p_year % 4 = 0 and (p_year % 100 <> 0 or p_year % 400 = 0))
      then make_date(p_year, 2, 28)
    else make_date(p_year, extract(month from p_birthday)::int, extract(day from p_birthday)::int)
  end
$$;

-- 보낼 알림 목록: 구독(기기)마다 한 줄
--  p_slot = 'morning' (오전 8시): 오늘 심방 예정, 오늘 생일, 일요일이면 이번 주 생일, 오늘 일정
--  p_slot = 'night'   (오후 10시): 오늘 예정이던 심방이 아직 '예정'이면 일지 쓰기
create function public.push_due(p_slot text, p_today date)
returns table (log_key text, member_id uuid, endpoint text, p256dh text, auth text, title text, body text, url text, tag text)
language sql stable security definer set search_path = '' as $$
  with people as (
    select m.id, m.birthday, private.label(m.display_name, m.birthday) as label
      from public.members m where m.active
  ),
  -- 이번 주(일~토) 생일
  week_bdays as (
    select p.id, p.label, b.d
      from people p
      cross join lateral (
        select x as d from (values (private.birthday_in(p.birthday, extract(year from p_today)::int)),
                                   (private.birthday_in(p.birthday, extract(year from p_today)::int + 1))) v(x)
      ) b
     where p.birthday is not null and b.d between p_today and p_today + 6
  ),
  msgs as (
    -- 오늘 심방 예정 (쓴 리더에게)
    select 'visit-am:' || v.id as log_key, v.written_by as member_id,
           '오늘 심방이 있어요' as title,
           coalesce(string_agg(t.label, ', '), '목원') || '님 심방이 오늘 예정돼 있어요.' as body,
           '/leader/visits/' || v.id as url, 'visit-' || v.id as tag
      from public.visits v
      left join public.visit_members vm on vm.visit_id = v.id
      left join people t on t.id = vm.member_id
     where p_slot = 'morning' and v.status = 'planned' and v.visit_date = p_today
     group by v.id, v.written_by
    union all
    -- 오늘 저녁: 아직 예정이면 일지 쓰기
    select 'visit-pm:' || v.id, v.written_by,
           '심방 일지를 써 주세요',
           coalesce(string_agg(t.label, ', '), '목원') || '님 심방은 잘 다녀오셨나요? 심방 일지를 남겨 주세요.',
           '/leader/visits/' || v.id, 'visit-' || v.id
      from public.visits v
      left join public.visit_members vm on vm.visit_id = v.id
      left join people t on t.id = vm.member_id
     where p_slot = 'night' and v.status = 'planned' and v.visit_date = p_today
     group by v.id, v.written_by
    union all
    -- 일요일: 이번 주 생일 (본인 생일은 빼고)
    select 'bday-week:' || p_today || ':' || r.id, r.id,
           '이번 주 생일',
           string_agg(b.label || ' ' || extract(month from b.d) || '월 ' || extract(day from b.d) || '일'
                      || ' (' || (array['일','월','화','수','목','금','토'])[extract(dow from b.d)::int + 1] || ')', ', ' order by b.d)
             || ' — 오늘 미리 축하해 주세요!',
           '/', 'bday-week'
      from people r
      join week_bdays b on b.id <> r.id
     where p_slot = 'morning' and extract(dow from p_today) = 0
     group by r.id
    union all
    -- 생일 당일 (본인 빼고)
    select 'bday:' || p_today || ':' || r.id, r.id,
           '오늘 생일이에요',
           '오늘은 ' || string_agg(b.label, ', ') || '님 생일이에요! 축하해 주세요.',
           '/', 'bday'
      from people r
      join week_bdays b on b.id <> r.id and b.d = p_today
     where p_slot = 'morning'
     group by r.id
    union all
    -- 오늘 일정 (모두에게)
    select 'event:' || e.id || ':' || r.id, r.id,
           '오늘 일정',
           e.title || coalesce(' · ' || e.place, ''),
           '/events/' || e.id, 'event-' || e.id
      from public.events e
      cross join people r
     where p_slot = 'morning' and e.start_date = p_today
  )
  select m.log_key, m.member_id, s.endpoint, s.p256dh, s.auth, m.title, m.body, m.url, m.tag
    from msgs m
    join public.push_subscriptions s on s.member_id = m.member_id
   where not exists (select 1 from private.push_log l where l.key = m.log_key)
$$;

create function public.push_mark_sent(p_keys text[]) returns void
language sql security definer set search_path = '' as $$
  insert into private.push_log (key) select distinct unnest(p_keys) on conflict do nothing;
  delete from private.push_log where sent_at < now() - interval '60 days';
$$;

create function public.push_drop_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

revoke all on function public.push_service_config(), public.push_store_vapid(text, text), public.push_due(text, date),
  public.push_mark_sent(text[]), public.push_drop_subscription(text) from public, anon, authenticated;
grant execute on function public.push_service_config(), public.push_store_vapid(text, text), public.push_due(text, date),
  public.push_mark_sent(text[]), public.push_drop_subscription(text) to service_role;
revoke all on function private.label(text, date), private.birthday_in(date, int) from public, anon;
