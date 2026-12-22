-- =====================================================================
-- 주일 출석 (리더만 보고 체크)
--  - 한 사람·한 주일에 한 줄: 예배 참석, 모임 참석
--  - week_start 는 주일(일요일)
-- =====================================================================

create table public.attendance (
  member_id uuid not null references public.members(id) on delete cascade,
  week_start date not null check (extract(dow from week_start) = 0),
  worship boolean not null default false,
  meeting boolean not null default false,
  checked_by uuid default private.current_member_id() references public.members(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (member_id, week_start)
);
create index attendance_week_idx on public.attendance(week_start);
alter table public.attendance enable row level security;

create policy attendance_select_leader on public.attendance for select to authenticated
  using ((select private.is_leader()));

-- 체크: 둘 다 false 면 줄을 지움
create function public.set_attendance(p_member_id uuid, p_week date, p_worship boolean, p_meeting boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  if p_week is null or extract(dow from p_week) <> 0 then
    raise exception '주일(일요일) 날짜로 체크해 주세요.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.members where id = p_member_id) then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  if not coalesce(p_worship, false) and not coalesce(p_meeting, false) then
    delete from public.attendance where member_id = p_member_id and week_start = p_week;
    return;
  end if;
  insert into public.attendance (member_id, week_start, worship, meeting, checked_by)
  values (p_member_id, p_week, coalesce(p_worship, false), coalesce(p_meeting, false), private.current_member_id())
  on conflict (member_id, week_start) do update
    set worship = excluded.worship, meeting = excluded.meeting, checked_by = excluded.checked_by, updated_at = now();
end $$;
revoke all on function public.set_attendance(uuid, date, boolean, boolean) from public, anon;
grant execute on function public.set_attendance(uuid, date, boolean, boolean) to authenticated;
