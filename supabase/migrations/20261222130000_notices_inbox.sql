-- =====================================================================
-- 받은 알림함
--  - 알림을 보낼 때마다 notices 에 한 줄씩 남겨, 종을 누르면 앱 안에서도 볼 수 있게
--  - 푸시를 꺼 둔 사람도 알림함에는 쌓임 (푸시는 구독한 기기에만)
--  - 같은 알림은 log_key 로 한 번만
-- =====================================================================

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  log_key text not null unique,
  title text not null,
  body text not null,
  url text not null default '/',
  tag text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notices_member_idx on public.notices(member_id, created_at desc);
alter table public.notices enable row level security;
create policy notices_select_own on public.notices for select to authenticated
  using (member_id = (select private.current_member_id()));

create function public.mark_notices_read() returns void
language sql security definer set search_path = '' as $$
  update public.notices set read_at = now()
   where member_id = private.current_member_id() and read_at is null;
$$;
revoke all on function public.mark_notices_read() from public, anon;
grant execute on function public.mark_notices_read() to authenticated;

-- 보낼 알림 내용 (사람마다 한 줄) — push_due / push_collect 가 같이 씀
create function private.push_messages(p_slot text, p_today date)
returns table (log_key text, member_id uuid, title text, body text, url text, tag text)
language sql stable security definer set search_path = '' as $$
  with people as (
    select m.id, m.birthday, private.label(m.display_name, m.birthday) as label
      from public.members m where m.active
  ),
  week_bdays as (
    select p.id, p.label, b.d
      from people p
      cross join lateral (
        select x as d from (values (private.birthday_in(p.birthday, extract(year from p_today)::int)),
                                   (private.birthday_in(p.birthday, extract(year from p_today)::int + 1))) v(x)
      ) b
     where p.birthday is not null and b.d between p_today and p_today + 6
  )
  select 'visit-am:' || v.id, v.written_by,
         '오늘 심방이 있어요',
         coalesce(string_agg(t.label, ', '), '목원') || '님 심방이 오늘 예정돼 있어요.',
         '/leader/visits/' || v.id, 'visit-' || v.id
    from public.visits v
    left join public.visit_members vm on vm.visit_id = v.id
    left join people t on t.id = vm.member_id
   where p_slot = 'morning' and v.status = 'planned' and v.visit_date = p_today
   group by v.id, v.written_by
  union all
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
  select 'bday:' || p_today || ':' || r.id, r.id,
         '오늘 생일이에요',
         '오늘은 ' || string_agg(b.label, ', ') || '님 생일이에요! 축하해 주세요.',
         '/', 'bday'
    from people r
    join week_bdays b on b.id <> r.id and b.d = p_today
   where p_slot = 'morning'
   group by r.id
  union all
  select 'event:' || e.id || ':' || r.id, r.id,
         '오늘 일정',
         e.title || coalesce(' · ' || e.place, ''),
         '/events/' || e.id, 'event-' || e.id
    from public.events e
    cross join people r
   where p_slot = 'morning' and e.start_date = p_today
$$;
revoke all on function private.push_messages(text, date) from public, anon, authenticated;

-- 미리 보기(dry): 보낼 내용만, 알림함에 남기지 않음
create or replace function public.push_due(p_slot text, p_today date)
returns table (log_key text, member_id uuid, endpoint text, p256dh text, auth text, title text, body text, url text, tag text)
language sql stable security definer set search_path = '' as $$
  select m.log_key, m.member_id, s.endpoint, s.p256dh, s.auth, m.title, m.body, m.url, m.tag
    from private.push_messages(p_slot, p_today) m
    left join public.push_subscriptions s on s.member_id = m.member_id
   where not exists (select 1 from public.notices n where n.log_key = m.log_key)
$$;

-- 실제 발송: 알림함에 새로 남긴 것만 돌려줌 (구독한 기기마다 한 줄, 구독 없으면 endpoint 비어 있음)
create function public.push_collect(p_slot text, p_today date)
returns table (log_key text, member_id uuid, endpoint text, p256dh text, auth text, title text, body text, url text, tag text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
    with ins as (
      insert into public.notices (member_id, log_key, title, body, url, tag)
      select m.member_id, m.log_key, m.title, m.body, m.url, m.tag
        from private.push_messages(p_slot, p_today) m
      on conflict (log_key) do nothing
      returning notices.log_key, notices.member_id, notices.title, notices.body, notices.url, notices.tag
    )
    select i.log_key, i.member_id, s.endpoint, s.p256dh, s.auth, i.title, i.body, i.url, i.tag
      from ins i
      join public.push_subscriptions s on s.member_id = i.member_id;
  -- 오래된 알림 정리
  delete from public.notices where created_at < now() - interval '90 days';
end $$;
revoke all on function public.push_collect(text, date) from public, anon, authenticated;
grant execute on function public.push_collect(text, date) to service_role;
