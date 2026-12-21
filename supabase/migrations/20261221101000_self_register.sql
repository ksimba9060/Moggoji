-- =====================================================================
-- 목원 직접 등록 (이름 + PIN + 목장 가입 코드)
--  - 처음 들어온 목원이 이름과 PIN을 정해 등록하고, 다음부터 그대로 로그인
--  - 목장 밖 사람을 막기 위해 단톡방에 공유한 "가입 코드"가 있어야 등록 가능
--  - 가입 코드를 여러 번 틀리면(15분에 10번) 잠시 등록을 막음
--  - 리더가 한 명도 없을 때 처음 등록하는 사람은 리더(목자)가 됨
--  - 가입 코드 값은 저장소에 넣지 않고 DB에만 둠 (리더가 앱에서 확인·변경)
-- =====================================================================

create table private.settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table private.settings enable row level security;
revoke all on private.settings from public, anon, authenticated;

create table private.join_failures (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
alter table private.join_failures enable row level security;
revoke all on private.join_failures from public, anon, authenticated;

-- 리더가 미리 등록하는 방식은 쓰지 않음
drop function public.admin_create_member(text, text, text, text, date);

-- ---------------------------------------------------------------------
-- 등록 (Edge Function pin-login 의 register 모드 전용)
-- ---------------------------------------------------------------------
create function public.pin_register(p_name text, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_code text := (select value from private.settings where key = 'join_code');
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

  -- 동시에 여러 명이 등록해도 '첫 리더' 판단이 꼬이지 않게 순서대로 처리
  perform pg_advisory_xact_lock(hashtext('mokkoji_register'));

  if exists (select 1 from public.members where display_name = v_name) then
    return jsonb_build_object('status', 'name_taken');
  end if;

  v_first := not exists (select 1 from public.members where role = 'leader' and active);

  insert into public.members (display_name, role, leader_title)
  values (v_name,
          case when v_first then 'leader' else 'member' end,
          case when v_first then '목자' end)
  returning id into v_id;

  insert into private.member_secrets (member_id, pin_hash, must_change_pin)
  values (v_id, private.hash_pin(p_pin), false);

  return jsonb_build_object('status', 'ok', 'member_id', v_id, 'is_leader', v_first);
end $$;

revoke all on function public.pin_register(text, text, text) from public, anon, authenticated;
grant execute on function public.pin_register(text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 리더용: 가입 코드 보기 / 바꾸기
-- ---------------------------------------------------------------------
create function public.admin_get_join_code() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  return (select value from private.settings where key = 'join_code');
end $$;

create function public.admin_set_join_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := trim(coalesce(p_code, ''));
begin
  perform private.assert_leader();
  if char_length(v_code) not between 4 and 20 or v_code ~ '\s' then
    raise exception '가입 코드는 띄어쓰기 없이 4~20자로 정해 주세요.' using errcode = '22023';
  end if;
  insert into private.settings (key, value) values ('join_code', v_code)
  on conflict (key) do update set value = excluded.value, updated_at = now();
  delete from private.join_failures;
end $$;

revoke all on function public.admin_get_join_code(), public.admin_set_join_code(text) from public, anon;
grant execute on function public.admin_get_join_code(), public.admin_set_join_code(text) to authenticated;
