-- =====================================================================
-- 5단계: 사랑방 편성 · 심방 일지
--  - 편성 기간 만들기(이전 편성 복사 가능), 현재 편성 지정, 목원 배치: 리더만
--  - 심방 기록 저장(대상 목원 여러 명을 한 번에): 리더만, 수정은 작성자만 (RLS 그대로 적용)
-- =====================================================================

-- 새 편성 기간 (p_copy_from 을 주면 그 편성의 사랑방·사랑장·목원을 그대로 복사)
create function public.admin_create_term(
  p_name text,
  p_start date,
  p_end date,
  p_copy_from uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_new uuid;
  r record;
begin
  perform private.assert_leader();
  if trim(coalesce(p_name, '')) = '' then
    raise exception '편성 이름을 입력해 주세요.' using errcode = '22023';
  end if;
  if p_start is null or p_end is null or p_end < p_start then
    raise exception '기간을 확인해 주세요.' using errcode = '22023';
  end if;

  insert into public.sarangbang_terms (name, start_date, end_date)
  values (trim(p_name), p_start, p_end)
  returning id into v_id;

  if p_copy_from is not null then
    for r in select * from public.sarangbangs where term_id = p_copy_from order by sort_order loop
      insert into public.sarangbangs (term_id, name, leader_id, sort_order)
      values (v_id, r.name, r.leader_id, r.sort_order)
      returning id into v_new;

      insert into public.sarangbang_members (sarangbang_id, member_id, term_id)
      select v_new, sm.member_id, v_id
        from public.sarangbang_members sm
        join public.members m on m.id = sm.member_id and m.active
       where sm.sarangbang_id = r.id;
    end loop;
  end if;

  -- 처음 만든 편성은 바로 현재 편성으로
  if not exists (select 1 from public.sarangbang_terms where is_current) then
    update public.sarangbang_terms set is_current = true where id = v_id;
  end if;

  return v_id;
end $$;

-- 현재 편성으로 지정 (한 번에 하나만)
create function public.admin_set_current_term(p_term uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  if not exists (select 1 from public.sarangbang_terms where id = p_term) then
    raise exception '편성을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  update public.sarangbang_terms set is_current = false where is_current and id <> p_term;
  update public.sarangbang_terms set is_current = true where id = p_term;
end $$;

-- 목원 배치/이동/빼기 (p_sarangbang 이 null 이면 미배치로)
create function public.admin_assign_member(p_term uuid, p_member uuid, p_sarangbang uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  if p_sarangbang is not null
     and not exists (select 1 from public.sarangbangs where id = p_sarangbang and term_id = p_term) then
    raise exception '사랑방을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  delete from public.sarangbang_members where term_id = p_term and member_id = p_member;
  if p_sarangbang is not null then
    insert into public.sarangbang_members (sarangbang_id, member_id, term_id)
    values (p_sarangbang, p_member, p_term);
  end if;
end $$;

revoke all on function public.admin_create_term(text, date, date, uuid),
                       public.admin_set_current_term(uuid),
                       public.admin_assign_member(uuid, uuid, uuid)
  from public, anon;
grant execute on function public.admin_create_term(text, date, date, uuid),
                          public.admin_set_current_term(uuid),
                          public.admin_assign_member(uuid, uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------------
-- 심방 기록 저장 — security invoker: RLS가 그대로 적용됨
--   (리더만 쓰기, 작성자 본인만 수정, visit_members 도 작성자만)
-- ---------------------------------------------------------------------
create function public.save_visit(
  p_id uuid,
  p_date date,
  p_place text,
  p_content text,
  p_member_ids uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if not private.is_leader() then
    raise exception '리더만 할 수 있어요.' using errcode = '42501';
  end if;
  if p_date is null then
    raise exception '날짜를 골라 주세요.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_member_ids), 0) = 0 then
    raise exception '심방한 목원을 한 명 이상 골라 주세요.' using errcode = '22023';
  end if;
  if trim(coalesce(p_content, '')) = '' then
    raise exception '내용을 입력해 주세요.' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.visits (visit_date, place, content)
    values (p_date, nullif(trim(p_place), ''), trim(p_content))
    returning id into v_id;
  else
    update public.visits
       set visit_date = p_date, place = nullif(trim(p_place), ''), content = trim(p_content)
     where id = p_id
     returning id into v_id;
    if v_id is null then
      raise exception '직접 쓴 심방 기록만 고칠 수 있어요.' using errcode = '42501';
    end if;
    delete from public.visit_members where visit_id = v_id;
  end if;

  insert into public.visit_members (visit_id, member_id)
  select distinct v_id, unnest(p_member_ids);

  return v_id;
end $$;

revoke all on function public.save_visit(uuid, date, text, text, uuid[]) from public, anon;
grant execute on function public.save_visit(uuid, date, text, text, uuid[]) to authenticated;
