-- 사랑방 테이블의 'for all' 쓰기 정책을 insert/update/delete 로 나눕니다.
-- (SELECT 정책이 두 개 겹쳐 매 조회마다 둘 다 검사하던 비효율 제거. 권한은 동일)
drop policy terms_write on public.sarangbang_terms;
create policy terms_insert on public.sarangbang_terms for insert to authenticated with check ((select private.is_leader()));
create policy terms_update on public.sarangbang_terms for update to authenticated using ((select private.is_leader())) with check ((select private.is_leader()));
create policy terms_delete on public.sarangbang_terms for delete to authenticated using ((select private.is_leader()));

drop policy sarangbangs_write on public.sarangbangs;
create policy sarangbangs_insert on public.sarangbangs for insert to authenticated with check ((select private.is_leader()));
create policy sarangbangs_update on public.sarangbangs for update to authenticated using ((select private.is_leader())) with check ((select private.is_leader()));
create policy sarangbangs_delete on public.sarangbangs for delete to authenticated using ((select private.is_leader()));

drop policy sarangbang_members_write on public.sarangbang_members;
create policy sarangbang_members_insert on public.sarangbang_members for insert to authenticated with check ((select private.is_leader()));
create policy sarangbang_members_update on public.sarangbang_members for update to authenticated using ((select private.is_leader())) with check ((select private.is_leader()));
create policy sarangbang_members_delete on public.sarangbang_members for delete to authenticated using ((select private.is_leader()));
