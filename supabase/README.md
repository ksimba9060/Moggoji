# supabase/

| 경로 | 내용 |
|---|---|
| `migrations/20261221100000_init_schema.sql` | 테이블, RLS(모든 테이블), 헬퍼 함수 |
| `migrations/20261221100100_auth_functions.sql` | PIN 로그인·PIN 변경·목원 관리 DB 함수 |
| `migrations/…_split_write_policies.sql`, `…_enable_pg_net.sql` | 정책 정리, 6단계용 HTTP 확장 |
| `functions/pin-login/` | 이름 + PIN → 세션 발급 Edge Function |
| `migrations/20261221101000_self_register.sql` | 목원 직접 등록(가입 코드), 가입 코드 관리 |
| `migrations/20261221102000_phone_birthday.sql` | 등록 시 전화번호·생일, 내 정보 수정 (전화번호는 본인·리더만) |
| `migrations/20261221103000_require_phone_birthday.sql` | 등록·내 정보에서 전화번호·생일 필수 |
| `migrations/20261221104000_photos_storage.sql` | 사진 저장소(private 버킷 `photos`), 업로드는 본인 폴더만, 삭제는 본인·리더 |
| `migrations/20261221105000_sarangbang_visits.sql` | 편성 만들기(복사)·현재 편성 지정·목원 배치, 심방 기록 저장 |

## 보안 구조

- PIN 해시 등 비밀 정보는 **`private` 스키마**에 있어 API로 아예 노출되지 않습니다.
- 모든 `public` 테이블에 RLS가 켜져 있고, 로그인하지 않은 사용자(anon)는 어떤 테이블도 읽을 수 없습니다.
- 목원은 로그인 화면 아래 [목장에 처음 왔어요]에서 이름·전화번호·생일·PIN·**목장 가입 코드**로 직접 등록합니다.
- 전화번호는 `member_contacts`에 따로 있고 **본인과 리더만** 볼 수 있습니다. 생일은 목원끼리 보입니다('이번 주 생일'용). 가입 코드를 15분에 10번 틀리면 잠시 등록이 막힙니다.
- 리더가 한 명도 없을 때 처음 등록한 사람은 리더(목자)가 됩니다. 나머지 리더는 목원 관리에서 역할을 바꿔 줍니다.
- 가입 코드 값은 저장소가 아니라 DB(`private.settings`)에만 있고, 리더가 앱의 목원 관리 화면에서 보고 바꿉니다.
- 리더 기능(PIN 초기화, 역할 변경, 비활성화, 가입 코드 등)은 DB 함수 안에서 `is_leader()`를 확인합니다. 화면에서 숨기는 것과 별개로 DB가 막습니다.
- PIN은 bcrypt 해시로 저장하고, 5번 틀릴 때마다 잠깁니다(10분 → 20분 → 40분 …, 최대 24시간).
- Edge Function은 Supabase가 자동으로 넣어 주는 secret 키 환경 변수만 씁니다. 코드에 비밀값이 없습니다.

## 바꿀 때

- DB: 새 파일을 `migrations/`에 추가해 적용 (`supabase db push` 또는 대시보드 SQL Editor)
- 함수: `supabase functions deploy pin-login`

## 푸시 알림

- 기기별 구독: `push_subscriptions` (본인만, `save_push_subscription` / `delete_push_subscription` RPC로만)
- 발송: Edge Function `push-notify` — pg_cron이 매일 오전 8시(`push-morning`), 오후 10시(`push-night`) 호출
- 비밀값은 저장소에 없음: 예약 실행 비밀번호와 VAPID 개인 키는 Supabase Vault에만 있고, 둘 다 서버 안에서 만들어졌음
- 보낼 내용은 `push_due(slot, date)`가 계산: 오늘 심방 예정(쓴 리더) · 밤 10시 아직 예정이면 일지 쓰기 · 일요일에 이번 주 생일 · 생일 당일 · 일정 당일
