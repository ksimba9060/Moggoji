-- =====================================================================
-- 4단계: 사진첩 저장소
--  - private 버킷 'photos' (로그인한 목원만 볼 수 있음, signed URL로 표시)
--  - 경로 규칙: {member_id}/{yyyy}/{uuid}.webp(또는 .jpg), 썸네일은 {uuid}_t.webp
--  - 업로드: 본인 폴더에만 / 삭제: 본인 폴더 또는 리더 / 수정: 없음
--  - 파일 1장 최대 2MB (브라우저에서 압축해서 올리므로 보통 0.2~0.4MB)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2 * 1024 * 1024, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy photos_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.current_member_id()) is not null);

create policy photos_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select private.current_member_id())::text
  );

create policy photos_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos'
    and (
      (storage.foldername(name))[1] = (select private.current_member_id())::text
      or (select private.is_leader())
    )
  );

-- photos 테이블: 본인 폴더 경로로만 등록 가능
drop policy photos_insert on public.photos;
create policy photos_insert on public.photos for insert to authenticated
  with check (
    uploaded_by = (select private.current_member_id())
    and storage_path like (select private.current_member_id())::text || '/%'
    and (thumb_path is null or thumb_path like (select private.current_member_id())::text || '/%')
  );

-- 수정은 캡션·연결 일정·찍은 날짜만 (경로·올린 사람은 못 바꿈)
revoke update on public.photos from authenticated;
grant update (caption, event_id, taken_at) on public.photos to authenticated;

-- 리더용: 사진 저장 공간 사용량 (무료 한도 1GB)
create function public.admin_storage_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_leader();
  return (
    select jsonb_build_object(
      'bytes', coalesce(sum((metadata ->> 'size')::bigint), 0),
      'files', count(*)
    )
    from storage.objects
    where bucket_id = 'photos'
  );
end $$;
revoke all on function public.admin_storage_usage() from public, anon;
grant execute on function public.admin_storage_usage() to authenticated;
