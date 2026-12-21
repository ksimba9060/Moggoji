-- 화면 문구 통일: 'PIN' → '비밀번호' (DB 함수가 돌려주는 안내 문구)

create or replace function private.assert_valid_pin(p text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p !~ '^\d{4}$' then
    raise exception '비밀번호는 숫자 4자리여야 해요.' using errcode = '22023';
  end if;
end $$;

create or replace function public.change_my_pin(p_current text, p_new text) returns jsonb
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
    return jsonb_build_object('status', 'bad_new', 'message', '새 비밀번호는 숫자 4자리여야 해요.');
  end if;
  if private.pin_is_weak(p_new) then
    return jsonb_build_object('status', 'bad_new', 'message', '같은 숫자나 연속된 숫자(예: 1111, 1234)는 쓸 수 없어요.');
  end if;
  if p_new = p_current then
    return jsonb_build_object('status', 'bad_new', 'message', '지금 비밀번호와 다른 번호로 바꿔 주세요.');
  end if;

  update private.member_secrets
     set pin_hash = private.hash_pin(p_new),
         must_change_pin = false,
         failed_attempts = 0,
         locked_until = null
   where member_id = v_id;

  return jsonb_build_object('status', 'ok');
end $$;
