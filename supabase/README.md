# supabase/

| 경로 | 내용 |
|---|---|
| `migrations/20261221100000_init_schema.sql` | 테이블, RLS(모든 테이블), 헬퍼 함수 |
| `migrations/20261221100100_auth_functions.sql` | PIN 로그인·PIN 변경·목원 관리 DB 함수 |
| `migrations/…_split_write_policies.sql`, `…_enable_pg_net.sql` | 정책 정리, 6단계용 HTTP 확장 |
| `functions/pin-login/` | 이름 + PIN → 세션 발급 Edge Function |
| `seed.example.sql` | 리더 초기 계정 예시 (실제 이름·PIN은 커밋 금지) |

## 보안 구조

- PIN 해시 등 비밀 정보는 **`private` 스키마**에 있어 API로 아예 노출되지 않습니다.
- 모든 `public` 테이블에 RLS가 켜져 있고, 로그인하지 않은 사용자(anon)는 어떤 테이블도 읽을 수 없습니다.
- 리더 기능(목원 추가, PIN 초기화 등)은 DB 함수 안에서 `is_leader()`를 확인합니다. 화면에서 숨기는 것과 별개로 DB가 막습니다.
- PIN은 bcrypt 해시로 저장하고, 5번 틀릴 때마다 잠깁니다(10분 → 20분 → 40분 …, 최대 24시간).
- Edge Function은 Supabase가 자동으로 넣어 주는 secret 키 환경 변수만 씁니다. 코드에 비밀값이 없습니다.

## 바꿀 때

- DB: 새 파일을 `migrations/`에 추가해 적용 (`supabase db push` 또는 대시보드 SQL Editor)
- 함수: `supabase functions deploy pin-login`
