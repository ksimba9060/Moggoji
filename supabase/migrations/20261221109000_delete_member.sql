-- =====================================================================
-- 리더: 목원 완전 삭제
--  목원 행을 지우면 기도제목·사진 기록·연락처·비밀번호·사랑방 배치·심방 대상 기록이 함께 지워져요 (FK cascade).
--  그 목원만 대상인 심방 일지, 그 목원이 쓴 심방 일지도 지우고, 로그인 계정(auth.users)도 지워요.
--  사진 파일(Storage)은 화면에서 이 함수를 부르기 전에 먼저 지워요.
-- =====================================================================

create function public.admin_delete_member(p_member_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members%rowtype;
begin
  perform private.assert_leader();

  select * into v_member from public.members where id = p_member_id for update;
  if not found then
    raise exception '목원을 찾을 수 없어요.' using errcode = 'P0002';
  end if;
  if p_member_id = private.current_member_id() then
    raise exception '내 계정은 지울 수 없어요.' using errcode = '42501';
  end if;
  if v_member.role = 'leader' and v_member.active then
    perform private.assert_leader_remains(p_member_id);
  end if;

  -- 이 목원만 대상인 심방 일지
  delete from public.visits v
   where exists (select 1 from public.visit_members vm where vm.visit_id = v.id and vm.member_id = p_member_id)
     and not exists (select 1 from public.visit_members vm where vm.visit_id = v.id and vm.member_id <> p_member_id);
  -- 이 목원이 쓴 심방 일지
  delete from public.visits where written_by = p_member_id;

  delete from public.members where id = p_member_id;

  if v_member.auth_user_id is not null then
    delete from auth.users where id = v_member.auth_user_id;
  end if;
end $$;

revoke all on function public.admin_delete_member(uuid) from public, anon;
grant execute on function public.admin_delete_member(uuid) to authenticated;
