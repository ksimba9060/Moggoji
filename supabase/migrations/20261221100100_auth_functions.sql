-- =====================================================================
-- 모꼬지 목장 — 2단계: PIN 로그인 · PIN 변경 · 목원 관리 함수
--  - pin_login_*   : Edge Function(pin-login)만 호출 가능 (service_role)
--  - my_profile / change_my_pin : 로그인한 본인
--  - admin_*       : 리더만 (함수 안에서 is_leader() 확인)
-- PIN은 bcrypt 해시로만 저장. 연속 5회 실패마다 잠금(10분 → 20분 → 40분 …, 최대 24시간).
-- =====================================================================

-- 너무 쉬운 PIN (같은 숫자 4개, 연속 숫자)
create function private.pin_is_weak(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p ~ '^(\d)\1{3}$'
      or p in ('0123','1234','2345','3456','4567','5678','6789',
               '9876','8765','7654','6543','5432','4321','3210')
$$;

-- 실패 횟수에 따른 잠금 시간 (5회마다)
create function private.lock_interval(failed int) returns interval
language sql immutable set search_path = '' as $$
  select least(interval '10 minutes' * power(2, (failed / 5) - 1), interval '24 hours')
$$;

create function private.hash_pin(p text) returns text
language sql volatile set search_path = '' as $$
  select extensions.crypt(p, extensions.gen_salt('bf', 10))
$$;

revoke all on function private.pin_is_weak(text), private.lock_interval(int), private.hash_pin(text)
  from public, anon, authenticated;

-- 실패 1회 기록 후 결과(jsonb) 반환
create function private.record_pin_failure(p_member_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_failed int;
  v_locked timestamptz;
begin
  update private.member_secrets
     set failed_attempts = failed_attempts + 1,
         locked_until = case when (failed_attempts + 1) % 5 = 0
                             then now() + private.lock_interval(failed_attempts + 1)
                             else locked_until end
   where member_id = p_member_id
   returning failed_attempts, locked_until into v_failed, v_locked;

  if v_locked is not null and v_locked > now() then
    return jsonb_build_object('status', 'locked', 'locked_until', v_locked);
  end if;
  return jsonb_build_object('status', 'invalid', 'remaining', 5 - (v_failed % 5));
end $$;
revoke all on function private.record_pin_failure(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- PIN 로그인 (Edge Function 전용)
-- ---------------------------------------------------------------------
create function public.pin_login_verify(p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members%rowtype;
  v_secret private.member_secrets%rowtype;
begin
  select * into v_member from public.members
   where display_name = trim(p_name) and active;

  if not found then
    perform private.hash_pin('0000');        -- 이름이 없어도 응답 시간을 비슷하게
    return jsonb_build_object('status', 'invalid');
  end if;

  select * into v_secret from private.member_secrets
   where member_id = v_member.id for update;
  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;

  if v_secret.locked_until is not null and v_secret.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'locked_until', v_secret.locked_until);
  end if;

  if p_pin ~ '^\d{4}$' and extensions.crypt(p_pin, v_secret.pin_hash) = v_secret.pin_hash then
    update private.member_secrets
       set failed_attempts = 0, locked_until = null
     where member_id = v_member.id;
    return jsonb_build_object(
      'status', 'ok',
      'member_id', v_member.id,
      'auth_user_id', v_member.auth_user_id,
      'auth_password', v_secret.auth_password,
      'must_change_pin', v_secret.must_change_pin
    );
  end if;

  return private.record_pin_failure(v_member.id);
end $$;

-- 첫 로그인 때 만든 Supabase Auth 계정을 목원과 연결
create function public.pin_login_link(p_member_id uuid, p_auth_user_id uuid, p_auth_password text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set auth_user_id = p_auth_user_id where id = p_member_id;
  update private.member_secrets set auth_password = p_auth_password where member_id = p_member_id;
end $$;

-- 같은 가상 이메일의 Auth 계정이 이미 있는지 (연결 중 실패했던 경우 복구용)
create function public.pin_login_find_auth_user(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where email = lower(p_email) limit 1
$$;

revoke all on function public.pin_login_verify(text, text),
                       public.pin_login_link(uuid, uuid, text),
                       public.pin_login_find_auth_user(text)
  from public, anon, authenticated;
grant execute on function public.pin_login_verify(text, text),
                          public.pin_login_link(uuid, uuid, text),
                          public.pin_login_find_auth_user(text)
  to service_role;

-- ---------------------------------------------------------------------
-- 본인용
-- ---------------------------------------------------------------------
create function public.my_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id,
    'display_name', m.display_name,
    'role', m.role,
    'leader_title', m.leader_title,
    'birthday', m.birthday,
    'must_change_pin', s.must_change_pin
  )
  from public.members m
  join private.member_secrets s on s.member_id = m.id
  where m.auth_user_id = auth.uid() and m.active
$$;

create function public.change_my_pin(p_current text, p_new text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := private.current_member_id();
  v_secret private.member_secrets%rowtype;
begin
  if v_id is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;

  select * into v_secret from private.member_secrets where member_id = v_id for update;

  if v_secret.locked_until is not null and v_secret.locked_until > now() then
    return jsonb_build_object('status', 'locked', 'locked_until', v_secret.locked_until);
  end if;

  if not (p_current ~ '^\d{4}$' and extensions.crypt(p_current, v_secret.pin_hash) = v_secret.pin_hash) then
    return private.record_pin_failure(v_id);
  end if;

  if p_new !~ '^\d{4}$' then
    return jsonb_build_object('status', 'bad_new', 'message', '새 PIN은 숫자 4자리여야 해요.');
  end if;
  if private.pin_is_weak(p_new) then
    return jsonb_build_object('status', 'bad_new', 'message', '같은 숫자나 연속된 숫자(예: 1111, 1234)는 쓸 수 없어요.');
  end if;
  if p_new = p_current then
    return jsonb_build_object('status', 'bad_new', 'message', '지금 PIN과 다른 번호로 바꿔 주세요.');
  end if;

  update private.member_secrets
     set pin_hash = private.hash_pin(p_new),
         must_change_pin = false,
         failed_attempts = 0,
         locked_until = null
   where member_id = v_id;

  return jsonb_build_object('status', 'ok');
end $$;

revoke all on function public.my_profile(), public.change_my_pin(text, text) from public, anon;
grant execute on function public.my_profile(), public.change_my_pin(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 리더용: 목원 관리
-- ---------------------------------------------------------------------
create function private.assert_leader() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_leader() then
    raise exception '리더만 할 수 있어요.' using errcode = '42501';
  end if;
end $$;
revoke all on function private.assert_leader() from public, anon;
grant execute on function private.assert_leader() to authenticated;

create function private.assert_valid_pin(p text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p !~ '^\d{4}$' then
    raise exception 'PIN은 숫자 4자리여야 해요.' using errcode = '22023';
  end if;
end $$;
revoke all on function private.assert_valid_pin(text) from public, anon;
grant execute on function private.assert_valid_pin(text) to authenticated;

create function private.assert_role(p_role text, p_title text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_role not in ('member', 'leader') then
    raise exception '역할이 올바르지 않아요.' using errcode = '22023';
  end if;
  if p_role = 'leader' and p_title not in ('목자', '사랑장') then
    raise exception '리더는 직분(목자 또는 사랑장)을 골라 주세요.' using errcode = '22023';
  end if;
end $$;
revoke all on function private.assert_role(text, text) from public, anon;
grant execute on function private.assert_role(text, text) to authenticated;

create function public.admin_list_members()
returns table (
  id uuid,
  display_name text,
  role text,
  leader_title text,
  birthday date,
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
    select m.id, m.display_name, m.role, m.leader_title, m.birthday, m.active,
           s.must_change_pin,
           case when s.locked_until > now() then s.locked_until end,
           m.auth_user_id is not null,
           m.created_at
      from public.members m
      join private.member_secrets s on s.member_id = m.id
     order by m.active desc, (m.role = 'leader') desc, m.display_name;
end $$;

create function public.admin_create_member(
  p_name text,
  p_pin text,
  p_role text default 'member',
  p_title text default null,
  p_birthday date default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_name text := trim(p_name);
begin
  perform private.assert_leader();
  perform private.assert_valid_pin(p_pin);
  perform private.assert_role(p_role, p_title);

  if v_name = '' then
    raise exception '이름을 입력해 주세요.' using errcode = '22023';
  end if;
  if exists (select 1 from public.members where display_name = v_name) then
    raise exception '같은 이름이 이미 있어요. 동명이인이면 "%B"처럼 구분해 주세요.', v_name using errcode = '23505';
  end if;

  insert into public.members (display_name, role, leader_title, birthday)
  values (v_name, p_role, case when p_role = 'leader' then p_title end, p_birthday)
  returning id into v_id;

  insert into private.member_secrets (member_id, pin_hash, must_change_pin)
  values (v_id, private.hash_pin(p_pin), true);

  return v_id;
end $$;

create function public.admin_reset_pin(p_member_id uuid, p_pin text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  perform private.assert_valid_pin(p_pin);
  update private.member_secrets
     set pin_hash = private.hash_pin(p_pin),
         must_change_pin = true,
         failed_attempts = 0,
         locked_until = null
   where member_id = p_member_id;
  if not found then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
end $$;

-- 활성 리더가 1명 이상 남는지 확인 (마지막 리더를 실수로 없애지 않게)
create function private.assert_leader_remains(p_except uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.members
     where role = 'leader' and active and id <> p_except
  ) then
    raise exception '리더가 최소 1명은 있어야 해요.' using errcode = '22023';
  end if;
end $$;
revoke all on function private.assert_leader_remains(uuid) from public, anon;
grant execute on function private.assert_leader_remains(uuid) to authenticated;

create function public.admin_update_member(
  p_member_id uuid,
  p_name text,
  p_role text,
  p_title text default null,
  p_birthday date default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.members%rowtype;
  v_name text := trim(p_name);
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
  if v_old.role = 'leader' and p_role <> 'leader' and v_old.active then
    perform private.assert_leader_remains(p_member_id);
  end if;

  update public.members
     set display_name = v_name,
         role = p_role,
         leader_title = case when p_role = 'leader' then p_title end,
         birthday = p_birthday
   where id = p_member_id;
end $$;

create function public.admin_set_active(p_member_id uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.members%rowtype;
begin
  perform private.assert_leader();
  select * into v_old from public.members where id = p_member_id for update;
  if not found then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  if not p_active and v_old.id = private.current_member_id() then
    raise exception '자기 자신은 비활성화할 수 없어요.' using errcode = '22023';
  end if;
  if not p_active and v_old.role = 'leader' then
    perform private.assert_leader_remains(p_member_id);
  end if;
  update public.members set active = p_active where id = p_member_id;
end $$;

revoke all on function public.admin_list_members(),
                       public.admin_create_member(text, text, text, text, date),
                       public.admin_reset_pin(uuid, text),
                       public.admin_update_member(uuid, text, text, text, date),
                       public.admin_set_active(uuid, boolean)
  from public, anon;
grant execute on function public.admin_list_members(),
                          public.admin_create_member(text, text, text, text, date),
                          public.admin_reset_pin(uuid, text),
                          public.admin_update_member(uuid, text, text, text, date),
                          public.admin_set_active(uuid, boolean)
  to authenticated;
