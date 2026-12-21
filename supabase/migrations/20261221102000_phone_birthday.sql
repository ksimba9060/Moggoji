-- =====================================================================
-- 등록할 때 전화번호·생일 입력
--  - 생일: members.birthday (목원끼리 보임 — 홈 '이번 주 생일'용)
--  - 전화번호: member_contacts 따로 보관, 본인과 리더만 볼 수 있음
--  - 본인은 설정 화면에서, 리더는 목원 관리에서 수정
-- =====================================================================

create table public.member_contacts (
  member_id uuid primary key references public.members(id) on delete cascade,
  phone text check (phone ~ '^01[016789]-\d{3,4}-\d{4}$'),
  updated_at timestamptz not null default now()
);
alter table public.member_contacts enable row level security;
revoke all on public.member_contacts from anon;
revoke insert, update, delete on public.member_contacts from authenticated;

create policy member_contacts_select on public.member_contacts for select to authenticated
  using (member_id = (select private.current_member_id()) or (select private.is_leader()));

-- 숫자만 뽑아 010-1234-5678 형태로. 빈 값이면 null, 형식이 틀리면 'invalid'
create function private.normalize_phone(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if d = '' then return null; end if;
  if d ~ '^01[016789]\d{8}$' then
    return substr(d, 1, 3) || '-' || substr(d, 4, 4) || '-' || substr(d, 8, 4);
  elsif d ~ '^01[016789]\d{7}$' then
    return substr(d, 1, 3) || '-' || substr(d, 4, 3) || '-' || substr(d, 7, 4);
  end if;
  return 'invalid';
end $$;
revoke all on function private.normalize_phone(text) from public, anon;
grant execute on function private.normalize_phone(text) to authenticated, service_role;

create function private.valid_birthday(p date) returns boolean
language sql stable set search_path = '' as $$
  select p is null or p between date '1900-01-01' and current_date
$$;
revoke all on function private.valid_birthday(date) from public, anon;
grant execute on function private.valid_birthday(date) to authenticated, service_role;

create function private.set_phone(p_member_id uuid, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_phone is null then
    delete from public.member_contacts where member_id = p_member_id;
  else
    insert into public.member_contacts (member_id, phone) values (p_member_id, p_phone)
    on conflict (member_id) do update set phone = excluded.phone, updated_at = now();
  end if;
end $$;
revoke all on function private.set_phone(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 등록: 전화번호·생일 추가 (시그니처가 바뀌어 다시 만듦)
-- ---------------------------------------------------------------------
drop function public.pin_register(text, text, text);

create function public.pin_register(
  p_name text,
  p_pin text,
  p_code text,
  p_phone text default null,
  p_birthday date default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_code text := (select value from private.settings where key = 'join_code');
  v_phone text := private.normalize_phone(p_phone);
  v_first boolean;
  v_id uuid;
begin
  delete from private.join_failures where at < now() - interval '1 day';

  if (select count(*) from private.join_failures where at > now() - interval '15 minutes') >= 10 then
    return jsonb_build_object('status', 'too_many');
  end if;

  if v_code is null or trim(coalesce(p_code, '')) <> v_code then
    insert into private.join_failures default values;
    return jsonb_build_object('status', 'bad_code');
  end if;

  if char_length(v_name) not between 1 and 20 then
    return jsonb_build_object('status', 'bad_name');
  end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' or private.pin_is_weak(p_pin) then
    return jsonb_build_object('status', 'bad_pin');
  end if;
  if v_phone = 'invalid' then
    return jsonb_build_object('status', 'bad_phone');
  end if;
  if not private.valid_birthday(p_birthday) then
    return jsonb_build_object('status', 'bad_birthday');
  end if;

  perform pg_advisory_xact_lock(hashtext('mokkoji_register'));

  if exists (select 1 from public.members where display_name = v_name) then
    return jsonb_build_object('status', 'name_taken');
  end if;

  v_first := not exists (select 1 from public.members where role = 'leader' and active);

  insert into public.members (display_name, role, leader_title, birthday)
  values (v_name,
          case when v_first then 'leader' else 'member' end,
          case when v_first then '목자' end,
          p_birthday)
  returning id into v_id;

  insert into private.member_secrets (member_id, pin_hash, must_change_pin)
  values (v_id, private.hash_pin(p_pin), false);

  perform private.set_phone(v_id, v_phone);

  return jsonb_build_object('status', 'ok', 'member_id', v_id, 'is_leader', v_first);
end $$;

revoke all on function public.pin_register(text, text, text, text, date) from public, anon, authenticated;
grant execute on function public.pin_register(text, text, text, text, date) to service_role;

-- ---------------------------------------------------------------------
-- 본인: 내 정보(전화번호·생일) 보기/수정
-- ---------------------------------------------------------------------
create or replace function public.my_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id,
    'display_name', m.display_name,
    'role', m.role,
    'leader_title', m.leader_title,
    'birthday', m.birthday,
    'phone', c.phone,
    'must_change_pin', s.must_change_pin
  )
  from public.members m
  join private.member_secrets s on s.member_id = m.id
  left join public.member_contacts c on c.member_id = m.id
  where m.auth_user_id = auth.uid() and m.active
$$;

create function public.update_my_info(p_phone text, p_birthday date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := private.current_member_id();
  v_phone text := private.normalize_phone(p_phone);
begin
  if v_id is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;
  if v_phone = 'invalid' then
    raise exception '전화번호를 확인해 주세요. (예: 010-1234-5678)' using errcode = '22023';
  end if;
  if not private.valid_birthday(p_birthday) then
    raise exception '생일을 확인해 주세요.' using errcode = '22023';
  end if;
  update public.members set birthday = p_birthday where id = v_id;
  perform private.set_phone(v_id, v_phone);
end $$;
revoke all on function public.update_my_info(text, date) from public, anon;
grant execute on function public.update_my_info(text, date) to authenticated;

-- ---------------------------------------------------------------------
-- 리더: 목원 목록에 전화번호, 수정에 전화번호 추가 (시그니처 변경)
-- ---------------------------------------------------------------------
drop function public.admin_list_members();
create function public.admin_list_members()
returns table (
  id uuid,
  display_name text,
  role text,
  leader_title text,
  birthday date,
  phone text,
  active boolean,
  must_change_pin boolean,
  locked_until timestamptz,
  has_logged_in boolean,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  return query
    select m.id, m.display_name, m.role, m.leader_title, m.birthday, c.phone, m.active,
           s.must_change_pin,
           case when s.locked_until > now() then s.locked_until end,
           m.auth_user_id is not null,
           m.created_at
      from public.members m
      join private.member_secrets s on s.member_id = m.id
      left join public.member_contacts c on c.member_id = m.id
     order by m.active desc, (m.role = 'leader') desc, m.display_name;
end $$;

drop function public.admin_update_member(uuid, text, text, text, date);
create function public.admin_update_member(
  p_member_id uuid,
  p_name text,
  p_role text,
  p_title text default null,
  p_birthday date default null,
  p_phone text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.members%rowtype;
  v_name text := trim(p_name);
  v_phone text := private.normalize_phone(p_phone);
begin
  perform private.assert_leader();
  perform private.assert_role(p_role, p_title);

  select * into v_old from public.members where id = p_member_id for update;
  if not found then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  if v_name = '' then
    raise exception '이름을 입력해 주세요.' using errcode = '22023';
  end if;
  if exists (select 1 from public.members where display_name = v_name and id <> p_member_id) then
    raise exception '같은 이름이 이미 있어요.' using errcode = '23505';
  end if;
  if v_phone = 'invalid' then
    raise exception '전화번호를 확인해 주세요. (예: 010-1234-5678)' using errcode = '22023';
  end if;
  if not private.valid_birthday(p_birthday) then
    raise exception '생일을 확인해 주세요.' using errcode = '22023';
  end if;
  if v_old.role = 'leader' and p_role <> 'leader' and v_old.active then
    perform private.assert_leader_remains(p_member_id);
  end if;

  update public.members
     set display_name = v_name,
         role = p_role,
         leader_title = case when p_role = 'leader' then p_title end,
         birthday = p_birthday
   where id = p_member_id;
  perform private.set_phone(p_member_id, v_phone);
end $$;

revoke all on function public.admin_list_members(),
                       public.admin_update_member(uuid, text, text, text, date, text)
  from public, anon;
grant execute on function public.admin_list_members(),
                          public.admin_update_member(uuid, text, text, text, date, text)
  to authenticated;
