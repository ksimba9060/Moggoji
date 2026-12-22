-- =====================================================================
-- 심방 일지: 예정 / 완료
--  - 예정: 날짜와 대상 목원만 있으면 되고 내용은 비워 둘 수 있음 (오늘 이후 날짜도 가능)
--  - 완료: 내용 필수, 오늘(한국 시간)까지의 날짜만
--  - 한 건에 목원 한 명
-- =====================================================================

alter table public.visits
  add column status text not null default 'done' check (status in ('planned', 'done'));

drop function public.save_visit(uuid, date, text, text, uuid[]);

create function public.save_visit(
  p_id uuid,
  p_date date,
  p_status text,
  p_content text,
  p_member_id uuid
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not private.is_leader() then
    raise exception '리더만 할 수 있어요.' using errcode = '42501';
  end if;
  if p_status not in ('planned', 'done') then
    raise exception '예정인지 완료인지 골라 주세요.' using errcode = '22023';
  end if;
  if p_date is null then
    raise exception '날짜를 골라 주세요.' using errcode = '22023';
  end if;
  if p_member_id is null then
    raise exception '심방할 목원을 골라 주세요.' using errcode = '22023';
  end if;
  if p_status = 'done' then
    if p_date > v_today then
      raise exception '완료한 심방은 오늘까지의 날짜만 고를 수 있어요.' using errcode = '22023';
    end if;
    if trim(coalesce(p_content, '')) = '' then
      raise exception '심방 내용을 입력해 주세요.' using errcode = '22023';
    end if;
  end if;

  if p_id is null then
    insert into public.visits (visit_date, status, content)
    values (p_date, p_status, trim(coalesce(p_content, '')))
    returning id into v_id;
  else
    update public.visits
       set visit_date = p_date, status = p_status, content = trim(coalesce(p_content, ''))
     where id = p_id
     returning id into v_id;
    if v_id is null then
      raise exception '직접 쓴 심방 기록만 고칠 수 있어요.' using errcode = '42501';
    end if;
    delete from public.visit_members where visit_id = v_id;
  end if;

  insert into public.visit_members (visit_id, member_id) values (v_id, p_member_id);
  return v_id;
end $$;

revoke all on function public.save_visit(uuid, date, text, text, uuid) from public, anon;
grant execute on function public.save_visit(uuid, date, text, text, uuid) to authenticated;
