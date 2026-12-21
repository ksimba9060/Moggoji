-- =====================================================================
-- 기도제목 시간 규칙
--  - 새로 쓰기: '이번 주'에만 (다음 주 미리 쓰기, 지난 주 뒤늦게 쓰기 막음)
--    '이번 주' = 한국 시간 오늘이 속한 주일. 2027-01-03 이전이면 첫 주(2027-01-03)
--  - 고치기·지우기: 처음 쓴 뒤 7일 안에만
--  - 리더의 '목원 삭제'처럼 서버 함수(security definer) 안에서 지울 때는 적용하지 않음
-- =====================================================================

create function private.current_prayer_week() returns date
language sql stable set search_path = '' as $$
  select least(greatest(d - extract(dow from d)::int, date '2027-01-03'), date '2028-12-31')
  from (select (now() at time zone 'Asia/Seoul')::date as d) t
$$;
revoke all on function private.current_prayer_week() from public, anon;
grant execute on function private.current_prayer_week() to authenticated, service_role;

create function private.prayer_time_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- 목원 본인이 앱에서 할 때만 적용 (리더의 목원 삭제 등 서버 함수 안에서는 통과)
  if current_user <> 'authenticated' then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if new.week_start > private.current_prayer_week() then
      raise exception '다음 주 기도제목은 미리 쓸 수 없어요.' using errcode = '42501';
    elsif new.week_start < private.current_prayer_week() then
      raise exception '지난 주 기도제목은 새로 쓸 수 없어요.' using errcode = '42501';
    end if;
    return new;
  end if;

  if old.created_at < now() - interval '7 days' then
    raise exception '쓴 지 일주일이 지난 기도제목은 고치거나 지울 수 없어요.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    new.week_start := old.week_start;
    new.created_at := old.created_at;
    return new;
  end if;
  return old;
end $$;

create trigger prayer_requests_time_guard
  before insert or update or delete on public.prayer_requests
  for each row execute function private.prayer_time_guard();
