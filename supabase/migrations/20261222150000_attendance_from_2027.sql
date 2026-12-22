-- 출석은 2027년 첫 주일(2027-01-03)부터만 기록
alter table public.attendance add constraint attendance_from_2027 check (week_start >= date '2027-01-03');

create or replace function public.set_attendance(p_member_id uuid, p_week date, p_worship boolean, p_meeting boolean) returns void
language plpgsql security definer set search_path = '' as $$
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
  if not coalesce(p_worship, false) and not coalesce(p_meeting, false) then
    delete from public.attendance where member_id = p_member_id and week_start = p_week;
    return;
  end if;
  insert into public.attendance (member_id, week_start, worship, meeting, checked_by)
  values (p_member_id, p_week, coalesce(p_worship, false), coalesce(p_meeting, false), private.current_member_id())
  on conflict (member_id, week_start) do update
    set worship = excluded.worship, meeting = excluded.meeting, checked_by = excluded.checked_by, updated_at = now();
end $$;
