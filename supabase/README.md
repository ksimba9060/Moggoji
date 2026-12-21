# supabase/

2단계부터 채워집니다.

- `migrations/` — 테이블, RLS, 헬퍼 함수 SQL
- `seed.sql` — 리더 3명 초기 계정
- `functions/` — Edge Functions (`pin-login`, `change-pin`, `admin-member`, `sync-prayers-to-docs`)

비밀값(service role 키, 구글 서비스 계정 JSON)은 이 폴더에 파일로 두지 않습니다.
Supabase 대시보드의 **Edge Functions > Secrets** 에만 등록합니다.
