-- 푸시 알림 예약 실행 (pg_cron, UTC 기준)
--  - 매일 오전 8시(한국) = 23:00 UTC 전날: morning
--  - 매일 오후 10시(한국) = 13:00 UTC: night
-- 비밀번호는 Vault에서 그때그때 읽어서 헤더로 보냄 (코드에 없음)
create extension if not exists pg_cron;

create function private.run_push(p_slot text) returns void
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://vqoecnkdwdgcichhbnrs.supabase.co/functions/v1/push-notify',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret' limit 1)
    ),
    body := jsonb_build_object('slot', p_slot),
    timeout_milliseconds := 30000
  );
$$;
revoke all on function private.run_push(text) from public, anon, authenticated;

select cron.schedule('push-morning', '0 23 * * *', $$select private.run_push('morning')$$);
select cron.schedule('push-night', '0 13 * * *', $$select private.run_push('night')$$);
