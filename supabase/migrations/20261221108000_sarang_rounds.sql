-- =====================================================================
-- 사랑방 편성을 '차수' 단위로
--  - 한 번 편성할 때 사랑방 여러 개(사랑장 + 사랑원)를 한꺼번에 저장
--  - 시작 날짜만 받고, 끝나는 날은 다음 차수 시작 전날로 자동 (마지막 차수는 비어 있음)
--  - 가장 최근에 시작한 차수가 '현재 사랑방'
-- =====================================================================

alter table public.sarangbang_terms alter column end_date drop not null;

-- 차수 순서대로 끝나는 날 다시 맞추고, 가장 최근 차수를 현재로
create function private.refresh_terms() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.sarangbang_terms t
     set end_date = n.next_start - 1
    from (
      select id, lead(start_date) over (order by start_date) as next_start
        from public.sarangbang_terms
    ) n
   where n.id = t.id
     and t.end_date is distinct from (n.next_start - 1);

  update public.sarangbang_terms set is_current = false where is_current;
  update public.sarangbang_terms set is_current = true
   where id = (select id from public.sarangbang_terms order by start_date desc limit 1);
end $$;
revoke all on function private.refresh_terms() from public, anon, authenticated;

-- 한 차수 저장 (p_term 이 null 이면 새로 만들기, 있으면 그 차수의 사랑방을 통째로 바꾸기)
--  p_rooms: [{ "leader_id": uuid, "member_ids": [uuid, ...] }, ...]
create function public.admin_save_round(p_term uuid, p_start date, p_rooms jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_term uuid := p_term;
  v_room jsonb;
  v_room_id uuid;
  v_leader uuid;
  v_ids uuid[] := '{}';
  v_members uuid[];
  v_order int := 0;
begin
  perform private.assert_leader();

  if p_start is null then
    raise exception '시작 날짜를 골라 주세요.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rooms) <> 'array' or jsonb_array_length(p_rooms) = 0 then
    raise exception '사랑방을 하나 이상 만들어 주세요.' using errcode = '22023';
  end if;
  if exists (select 1 from public.sarangbang_terms where start_date = p_start and id is distinct from p_term) then
    raise exception '같은 시작 날짜의 편성이 이미 있어요.' using errcode = '23505';
  end if;

  -- 확인: 사랑장·사랑원이 모두 활동 중인 목원이고, 한 사람이 두 번 들어가지 않았는지
  for v_room in select * from jsonb_array_elements(p_rooms) loop
    v_leader := nullif(v_room->>'leader_id', '')::uuid;
    if v_leader is null then
      raise exception '사랑장 이름을 모두 입력해 주세요.' using errcode = '22023';
    end if;
    v_members := coalesce(array(select jsonb_array_elements_text(v_room->'member_ids')::uuid), '{}');
    if cardinality(v_members) = 0 then
      raise exception '사랑방마다 사랑원을 한 명 이상 입력해 주세요.' using errcode = '22023';
    end if;
    v_ids := v_ids || v_leader || v_members;
  end loop;

  if cardinality(v_ids) <> (select count(distinct x) from unnest(v_ids) x) then
    raise exception '같은 사람이 두 번 들어갔어요.' using errcode = '22023';
  end if;
  if (select count(*) from public.members where id = any(v_ids) and active) <> cardinality(v_ids) then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;

  if v_term is null then
    insert into public.sarangbang_terms (name, start_date)
    values ((select count(*) + 1 from public.sarangbang_terms)::text || '차', p_start)
    returning id into v_term;
  else
    update public.sarangbang_terms set start_date = p_start where id = v_term;
    if not found then
      raise exception '편성을 찾을 수 없어요.' using errcode = 'P0002';
    end if;
    delete from public.sarangbangs where term_id = v_term;
  end if;

  for v_room in select * from jsonb_array_elements(p_rooms) loop
    v_order := v_order + 1;
    v_leader := (v_room->>'leader_id')::uuid;
    insert into public.sarangbangs (term_id, name, leader_id, sort_order)
    values (v_term, (select display_name from public.members where id = v_leader) || ' 사랑', v_leader, v_order)
    returning id into v_room_id;

    insert into public.sarangbang_members (sarangbang_id, member_id, term_id)
    select v_room_id, x::uuid, v_term from jsonb_array_elements_text(v_room->'member_ids') x;
  end loop;

  perform private.refresh_terms();
  return v_term;
end $$;

-- 차수 삭제 (끝나는 날·현재 표시를 다시 맞춤)
create function public.admin_delete_round(p_term uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  delete from public.sarangbang_terms where id = p_term;
  perform private.refresh_terms();
end $$;

revoke all on function public.admin_save_round(uuid, date, jsonb), public.admin_delete_round(uuid) from public, anon;
grant execute on function public.admin_save_round(uuid, date, jsonb), public.admin_delete_round(uuid) to authenticated;
