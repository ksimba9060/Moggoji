-- HTTP 호출용 확장. 6단계(기도제목 → 구글 독스 자동 기록)의 Database Webhook이 사용합니다.
create extension if not exists pg_net with schema extensions;
