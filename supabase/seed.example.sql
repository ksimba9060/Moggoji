-- =====================================================================
-- 리더 초기 계정 만들기 (예시)
-- 실제 이름과 PIN은 저장소에 커밋하지 않습니다(공개 저장소).
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 이름·PIN만 바꿔서 한 번 실행하세요.
-- 그 다음부터 목원 추가는 앱의 [더보기 > 목원 관리]에서 합니다.
-- =====================================================================
with new_members as (
  insert into public.members (display_name, role, leader_title) values
    ('목자이름',   'leader', '목자'),
    ('사랑장이름1', 'leader', '사랑장'),
    ('사랑장이름2', 'leader', '사랑장')
  returning id, display_name
)
insert into private.member_secrets (member_id, pin_hash, must_change_pin)
select id,
       private.hash_pin(case display_name
         when '목자이름'   then '0000'   -- ← 임시 PIN (첫 로그인 때 바꾸게 됨)
         when '사랑장이름1' then '0000'
         when '사랑장이름2' then '0000'
       end),
       true
from new_members;
