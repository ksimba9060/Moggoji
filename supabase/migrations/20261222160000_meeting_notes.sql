-- 주일마다 목장 모임 내용 (예: 빌립보서 11-12과) — 리더만
create table public.meeting_notes (
  week_start date primary key check (extract(dow from week_start) = 0 and week_start >= date '2027-01-03'),
  content text not null check (char_length(content) between 1 and 200),
  updated_by uuid default private.current_member_id() references public.members(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.meeting_notes enable row level security;
create policy meeting_notes_select_leader on public.meeting_notes for select to authenticated
  using ((select private.is_leader()));

create function public.set_meeting_note(p_week date, p_content text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := btrim(coalesce(p_content, ''));
begin
  perform private.assert_leader();
  if p_week is null or extract(dow from p_week) <> 0 or p_week < date '2027-01-03' then
    raise exception '2027년 1월 3일부터 주일 날짜로 적어 주세요.' using errcode = '22023';
  end if;
  if v = '' then
    delete from public.meeting_notes where week_start = p_week;
    return;
  end if;
  if char_length(v) > 200 then
    raise exception '200자까지 적을 수 있어요.' using errcode = '22023';
  end if;
  insert into public.meeting_notes (week_start, content, updated_by)
  values (p_week, v, private.current_member_id())
  on conflict (week_start) do update set content = excluded.content, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function public.set_meeting_note(date, text) from public, anon;
grant execute on function public.set_meeting_note(date, text) to authenticated;
