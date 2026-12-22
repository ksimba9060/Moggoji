-- 예배·모임 중 하나만 왔을 때 짧은 불참 사유 (30자)
alter table public.attendance add column absence_reason text check (absence_reason is null or char_length(absence_reason) between 1 and 30);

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
    set worship = excluded.worship, meeting = excluded.meeting, checked_by = excluded.checked_by, updated_at = now(),
        -- 둘 다 왔으면 사유는 필요 없음
        absence_reason = case when excluded.worship and excluded.meeting then null else public.attendance.absence_reason end;
end $$;

create function public.set_absence_reason(p_member_id uuid, p_week date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform private.assert_leader();
  if v is not null and char_length(v) > 30 then
    raise exception '불참 사유는 30자까지 적을 수 있어요.' using errcode = '22023';
  end if;
  update public.attendance set absence_reason = v, updated_at = now()
   where member_id = p_member_id and week_start = p_week and worship <> meeting;
  if not found and v is not null then
    raise exception '예배·모임 중 하나만 체크했을 때 적을 수 있어요.' using errcode = '22023';
  end if;
end $$;
revoke all on function public.set_absence_reason(uuid, date, text) from public, anon;
grant execute on function public.set_absence_reason(uuid, date, text) to authenticated;
