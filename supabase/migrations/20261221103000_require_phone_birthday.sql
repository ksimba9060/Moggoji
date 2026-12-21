-- 등록·내 정보 수정에서 전화번호와 생일을 필수로 (리더가 고칠 때는 선택 그대로)

create or replace function public.pin_register(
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
  if v_phone is null or v_phone = 'invalid' then
    return jsonb_build_object('status', 'bad_phone');
  end if;
  if p_birthday is null or not private.valid_birthday(p_birthday) then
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

create or replace function public.update_my_info(p_phone text, p_birthday date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := private.current_member_id();
  v_phone text := private.normalize_phone(p_phone);
begin
  if v_id is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;
  if v_phone is null then
    raise exception '전화번호를 입력해 주세요.' using errcode = '22023';
  end if;
  if v_phone = 'invalid' then
    raise exception '전화번호를 확인해 주세요. (예: 010-1234-5678)' using errcode = '22023';
  end if;
  if p_birthday is null then
    raise exception '생일을 입력해 주세요.' using errcode = '22023';
  end if;
  if not private.valid_birthday(p_birthday) then
    raise exception '생일을 확인해 주세요.' using errcode = '22023';
  end if;
  update public.members set birthday = p_birthday where id = v_id;
  perform private.set_phone(v_id, v_phone);
end $$;
