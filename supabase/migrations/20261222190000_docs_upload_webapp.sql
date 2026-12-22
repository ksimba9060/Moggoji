-- 앱의 [업로드] 버튼 → 서버(docs-sync) → 목자 계정의 Apps Script 웹 앱으로 바로 보냄
-- 웹 앱 주소는 Apps Script가 setup 때 스스로 등록 (앱 화면에는 안 보임)
create table private.docs_webapp (
  id int primary key default 1 check (id = 1),
  url text not null check (url ~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$'),
  updated_at timestamptz not null default now()
);

create function public.docs_set_webapp(p_url text) returns void
language sql security definer set search_path = '' as $$
  insert into private.docs_webapp (id, url) values (1, p_url)
  on conflict (id) do update set url = excluded.url, updated_at = now();
$$;
revoke all on function public.docs_set_webapp(text) from public, anon, authenticated;
grant execute on function public.docs_set_webapp(text) to service_role;

-- 서버만: 웹 앱 주소 + 연결 키
create function public.docs_webapp_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'url', (select url from private.docs_webapp where id = 1),
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'docs_sync_key'));
$$;
revoke all on function public.docs_webapp_config() from public, anon, authenticated;
grant execute on function public.docs_webapp_config() to service_role;

-- 서버만: 이 로그인 사용자가 리더인지
create function public.docs_is_leader(p_uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where auth_user_id = p_uid and role = 'leader' and active);
$$;
revoke all on function public.docs_is_leader(uuid) from public, anon, authenticated;
grant execute on function public.docs_is_leader(uuid) to service_role;
