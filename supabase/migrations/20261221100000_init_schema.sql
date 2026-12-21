-- =====================================================================
-- 모꼬지 목장 — 2단계: 테이블, RLS, 헬퍼 함수
-- 원칙: 모든 테이블 RLS ON, 기본 전부 거부, 필요한 것만 허용.
--       비밀 정보(PIN 해시 등)는 API에 노출되지 않는 private 스키마에 둔다.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

-- 로그인하지 않은 사용자(anon)는 public 테이블에 아무 권한도 없다.
alter default privileges in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------------
-- 목원
-- ---------------------------------------------------------------------
create table public.members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null unique check (char_length(trim(display_name)) between 1 and 20),
  role text not null default 'member' check (role in ('member', 'leader')),
  leader_title text check (leader_title in ('목자', '사랑장')),
  birthday date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint leader_title_only_for_leaders check (leader_title is null or role = 'leader')
);

-- 로그인 비밀 정보 — API로 접근 불가(private 스키마, 권한 없음, RLS ON 정책 없음)
create table private.member_secrets (
  member_id uuid primary key references public.members(id) on delete cascade,
  pin_hash text not null,                 -- extensions.crypt(pin, gen_salt('bf'))
  auth_password text,                     -- Supabase Auth용 랜덤 비밀번호(첫 로그인 때 서버가 생성)
  failed_attempts int not null default 0,
  locked_until timestamptz,
  must_change_pin boolean not null default true
);
revoke all on private.member_secrets from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 헬퍼 함수 (RLS 정책에서 사용)
-- ---------------------------------------------------------------------
create function private.current_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members where auth_user_id = auth.uid() and active
$$;

create function private.is_leader() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members
    where auth_user_id = auth.uid() and role = 'leader' and active
  )
$$;

revoke all on function private.current_member_id(), private.is_leader() from public, anon;
grant execute on function private.current_member_id(), private.is_leader() to authenticated, service_role;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 심방 일지 (리더 전용)
-- ---------------------------------------------------------------------
create table public.visits (
  id uuid primary key default gen_random_uuid(),
  visit_date date not null,
  place text,
  content text not null check (char_length(content) <= 5000),
  written_by uuid not null default private.current_member_id() references public.members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger visits_touch before update on public.visits
  for each row execute function private.touch_updated_at();

create table public.visit_members (
  visit_id uuid references public.visits(id) on delete cascade,
  member_id uuid references public.members(id) on delete cascade,
  primary key (visit_id, member_id)
);
create index visit_members_member_idx on public.visit_members(member_id);

-- ---------------------------------------------------------------------
-- 목장 일정
-- ---------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 100),
  start_date date not null,
  end_date date,
  place text,
  description text,
  created_by uuid default private.current_member_id() references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint events_date_order check (end_date is null or end_date >= start_date)
);
create index events_start_idx on public.events(start_date);

-- ---------------------------------------------------------------------
-- 사진
-- ---------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  thumb_path text,
  event_id uuid references public.events(id) on delete set null,
  caption text check (char_length(caption) <= 500),
  uploaded_by uuid not null default private.current_member_id() references public.members(id) on delete cascade,
  taken_at date,
  created_at timestamptz not null default now()
);
create index photos_event_idx on public.photos(event_id);
create index photos_created_idx on public.photos(created_at desc);
create index photos_uploader_idx on public.photos(uploaded_by);

-- ---------------------------------------------------------------------
-- 사랑방 편성
-- ---------------------------------------------------------------------
create table public.sarangbang_terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  constraint terms_date_order check (end_date >= start_date)
);
create unique index one_current_term on public.sarangbang_terms (is_current) where is_current;

create table public.sarangbangs (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.sarangbang_terms(id) on delete cascade,
  name text not null,
  leader_id uuid references public.members(id) on delete set null,
  sort_order int not null default 0,
  unique (id, term_id)
);
create index sarangbangs_term_idx on public.sarangbangs(term_id);

create table public.sarangbang_members (
  sarangbang_id uuid not null,
  member_id uuid not null references public.members(id) on delete cascade,
  term_id uuid not null references public.sarangbang_terms(id) on delete cascade,
  primary key (sarangbang_id, member_id),
  unique (term_id, member_id),                                  -- 한 편성 기간에 한 사랑방만
  foreign key (sarangbang_id, term_id)                          -- 사랑방과 편성 기간이 어긋나지 않게
    references public.sarangbangs(id, term_id) on delete cascade
);
create index sarangbang_members_member_idx on public.sarangbang_members(member_id);

-- ---------------------------------------------------------------------
-- 주간 기도제목 (2027-01-03 ~ 2028-12-31, 매 주일)
-- ---------------------------------------------------------------------
create table public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default private.current_member_id() references public.members(id) on delete cascade,
  week_start date not null check (
    extract(dow from week_start) = 0
    and week_start between '2027-01-03' and '2028-12-31'
  ),
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id, week_start)
);
create index prayer_requests_week_idx on public.prayer_requests(week_start);
create trigger prayer_requests_touch before update on public.prayer_requests
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------
-- 구글 독스 동기화 기록
-- ---------------------------------------------------------------------
create table public.doc_sync_log (
  id bigint generated always as identity primary key,
  week_start date not null,
  status text not null check (status in ('success', 'error')),
  message text,
  synced_at timestamptz not null default now()
);

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.members            enable row level security;
alter table private.member_secrets    enable row level security;
alter table public.visits             enable row level security;
alter table public.visit_members      enable row level security;
alter table public.events             enable row level security;
alter table public.photos             enable row level security;
alter table public.sarangbang_terms   enable row level security;
alter table public.sarangbangs        enable row level security;
alter table public.sarangbang_members enable row level security;
alter table public.prayer_requests    enable row level security;
alter table public.doc_sync_log       enable row level security;

-- anon(로그인 안 한 사람)은 어떤 테이블도 못 본다.
revoke all on all tables in schema public from anon;

-- members: 목원 전체 읽기. 쓰기는 리더용 함수(security definer)로만.
create policy members_select on public.members for select to authenticated
  using ((select private.current_member_id()) is not null);
revoke insert, update, delete on public.members from authenticated;

-- private.member_secrets: 정책 없음 = 아무도 못 읽음

-- visits: 리더만 읽기/쓰기, 수정·삭제는 작성자
create policy visits_select on public.visits for select to authenticated
  using ((select private.is_leader()));
create policy visits_insert on public.visits for insert to authenticated
  with check ((select private.is_leader()) and written_by = (select private.current_member_id()));
create policy visits_update on public.visits for update to authenticated
  using ((select private.is_leader()) and written_by = (select private.current_member_id()))
  with check (written_by = (select private.current_member_id()));
create policy visits_delete on public.visits for delete to authenticated
  using ((select private.is_leader()) and written_by = (select private.current_member_id()));

create policy visit_members_select on public.visit_members for select to authenticated
  using ((select private.is_leader()));
create policy visit_members_insert on public.visit_members for insert to authenticated
  with check (exists (
    select 1 from public.visits v
    where v.id = visit_id and v.written_by = (select private.current_member_id())
  ) and (select private.is_leader()));
create policy visit_members_delete on public.visit_members for delete to authenticated
  using (exists (
    select 1 from public.visits v
    where v.id = visit_id and v.written_by = (select private.current_member_id())
  ) and (select private.is_leader()));

-- events: 목원 읽기, 리더 쓰기
create policy events_select on public.events for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy events_insert on public.events for insert to authenticated
  with check ((select private.is_leader()));
create policy events_update on public.events for update to authenticated
  using ((select private.is_leader())) with check ((select private.is_leader()));
create policy events_delete on public.events for delete to authenticated
  using ((select private.is_leader()));

-- photos: 목원 읽기, 본인 이름으로만 올리기, 수정·삭제는 본인 또는 리더
create policy photos_select on public.photos for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy photos_insert on public.photos for insert to authenticated
  with check (uploaded_by = (select private.current_member_id()));
create policy photos_update on public.photos for update to authenticated
  using (uploaded_by = (select private.current_member_id()) or (select private.is_leader()))
  with check (uploaded_by = (select private.current_member_id()) or (select private.is_leader()));
create policy photos_delete on public.photos for delete to authenticated
  using (uploaded_by = (select private.current_member_id()) or (select private.is_leader()));

-- 사랑방: 목원은 현재 편성만, 리더는 전체. 쓰기는 리더.
create policy terms_select on public.sarangbang_terms for select to authenticated
  using ((select private.is_leader()) or (is_current and (select private.current_member_id()) is not null));
create policy terms_write on public.sarangbang_terms for all to authenticated
  using ((select private.is_leader())) with check ((select private.is_leader()));

create policy sarangbangs_select on public.sarangbangs for select to authenticated
  using ((select private.is_leader()) or (
    (select private.current_member_id()) is not null
    and exists (select 1 from public.sarangbang_terms t where t.id = term_id and t.is_current)
  ));
create policy sarangbangs_write on public.sarangbangs for all to authenticated
  using ((select private.is_leader())) with check ((select private.is_leader()));

create policy sarangbang_members_select on public.sarangbang_members for select to authenticated
  using ((select private.is_leader()) or (
    (select private.current_member_id()) is not null
    and exists (select 1 from public.sarangbang_terms t where t.id = term_id and t.is_current)
  ));
create policy sarangbang_members_write on public.sarangbang_members for all to authenticated
  using ((select private.is_leader())) with check ((select private.is_leader()));

-- 기도제목: 목원 전체 읽기, 본인만 작성·수정·삭제
create policy prayers_select on public.prayer_requests for select to authenticated
  using ((select private.current_member_id()) is not null);
create policy prayers_insert on public.prayer_requests for insert to authenticated
  with check (member_id = (select private.current_member_id()));
create policy prayers_update on public.prayer_requests for update to authenticated
  using (member_id = (select private.current_member_id()))
  with check (member_id = (select private.current_member_id()));
create policy prayers_delete on public.prayer_requests for delete to authenticated
  using (member_id = (select private.current_member_id()));

-- 동기화 기록: 리더 읽기, 쓰기는 service role만(정책 없음)
create policy doc_sync_log_select on public.doc_sync_log for select to authenticated
  using ((select private.is_leader()));
revoke insert, update, delete on public.doc_sync_log from authenticated;
