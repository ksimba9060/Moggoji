-- =====================================================================
-- 내 정보에 직업(학생은 전공) · 본가 · 신앙생활 이력 추가
--  - 전화번호와 같은 member_contacts 표에 보관 → 본인과 리더만 볼 수 있음 (기존 RLS 그대로)
--  - 등록할 때와 내 정보 수정에서 필수, 리더가 목원 정보를 고칠 때는 건드리지 않음
-- =====================================================================

alter table public.member_contacts
  add column job text check (char_length(job) <= 50),
  add column hometown text check (char_length(hometown) <= 50),
  add column faith text check (char_length(faith) <= 100);

-- 전화번호를 비워도 행을 지우지 않게 (새 항목이 같이 지워지지 않도록)
create or replace function private.set_phone(p_member_id uuid, p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.member_contacts (member_id, phone) values (p_member_id, p_phone)
  on conflict (member_id) do update set phone = excluded.phone, updated_at = now();
end $$;
revoke all on function private.set_phone(uuid, text) from public, anon, authenticated;

create function private.set_profile_extra(p_member_id uuid, p_job text, p_hometown text, p_faith text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.member_contacts (member_id, job, hometown, faith)
  values (p_member_id, nullif(trim(p_job), ''), nullif(trim(p_hometown), ''), nullif(trim(p_faith), ''))
  on conflict (member_id) do update
    set job = excluded.job, hometown = excluded.hometown, faith = excluded.faith, updated_at = now();
end $$;
revoke all on function private.set_profile_extra(uuid, text, text, text) from public, anon, authenticated;

-- 빈 값/너무 긴 값 확인. 문제가 있으면 상태 코드, 없으면 null
create function private.check_profile_extra(p_job text, p_hometown text, p_faith text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_job, ''))) not between 1 and 50 then return 'bad_job'; end if;
  if char_length(trim(coalesce(p_hometown, ''))) not between 1 and 50 then return 'bad_hometown'; end if;
  if char_length(trim(coalesce(p_faith, ''))) not between 1 and 100 then return 'bad_faith'; end if;
  return null;
end $$;
revoke all on function private.check_profile_extra(text, text, text) from public, anon;
grant execute on function private.check_profile_extra(text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 등록 (시그니처 변경)
-- ---------------------------------------------------------------------
drop function public.pin_register(text, text, text, text, date);

create function public.pin_register(
  p_name text,
  p_pin text,
  p_code text,
  p_phone text default null,
  p_birthday date default null,
  p_job text default null,
  p_hometown text default null,
  p_faith text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_code text := (select value from private.settings where key = 'join_code');
  v_phone text := private.normalize_phone(p_phone);
  v_extra text := private.check_profile_extra(p_job, p_hometown, p_faith);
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
  if v_extra is not null then
    return jsonb_build_object('status', v_extra);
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
  perform private.set_profile_extra(v_id, p_job, p_hometown, p_faith);

  return jsonb_build_object('status', 'ok', 'member_id', v_id, 'is_leader', v_first);
end $$;

revoke all on function public.pin_register(text, text, text, text, date, text, text, text) from public, anon, authenticated;
grant execute on function public.pin_register(text, text, text, text, date, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 본인: 내 정보 보기 / 수정 (시그니처 변경)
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
    'job', c.job,
    'hometown', c.hometown,
    'faith', c.faith,
    'must_change_pin', s.must_change_pin
  )
  from public.members m
  join private.member_secrets s on s.member_id = m.id
  left join public.member_contacts c on c.member_id = m.id
  where m.auth_user_id = auth.uid() and m.active
$$;

drop function public.update_my_info(text, date);

create function public.update_my_info(p_phone text, p_birthday date, p_job text, p_hometown text, p_faith text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := private.current_member_id();
  v_phone text := private.normalize_phone(p_phone);
  v_extra text := private.check_profile_extra(p_job, p_hometown, p_faith);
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
  if v_extra = 'bad_job' then
    raise exception '직업(학생이면 전공)을 입력해 주세요. (50자 이내)' using errcode = '22023';
  elsif v_extra = 'bad_hometown' then
    raise exception '본가를 입력해 주세요. (50자 이내)' using errcode = '22023';
  elsif v_extra = 'bad_faith' then
    raise exception '신앙생활 이력을 입력해 주세요. (100자 이내)' using errcode = '22023';
  end if;
  update public.members set birthday = p_birthday where id = v_id;
  perform private.set_phone(v_id, v_phone);
  perform private.set_profile_extra(v_id, p_job, p_hometown, p_faith);
end $$;
revoke all on function public.update_my_info(text, date, text, text, text) from public, anon;
grant execute on function public.update_my_info(text, date, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 리더: 목원 목록에 새 항목 추가 (시그니처 변경)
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
  job text,
  hometown text,
  faith text,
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
    select m.id, m.display_name, m.role, m.leader_title, m.birthday, c.phone, c.job, c.hometown, c.faith, m.active,
           s.must_change_pin,
           case when s.locked_until > now() then s.locked_until end,
           m.auth_user_id is not null,
           m.created_at
      from public.members m
      join private.member_secrets s on s.member_id = m.id
      left join public.member_contacts c on c.member_id = m.id
     order by m.active desc, (m.role = 'leader') desc, m.display_name;
end $$;
revoke all on function public.admin_list_members() from public, anon;
grant execute on function public.admin_list_members() to authenticated;
