-- 온라인 목장 보고서: 목자도 '문태웅' 사랑장 표의 맨 아래 줄에 (그 사랑장이 없으면 첫 표)
create or replace function public.docs_week_payload(p_week date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term uuid;
  v_checked boolean;
  v_groups jsonb;
  v_shep public.members;
  v_shep_obj jsonb;
  v_idx int;
begin
  select id into v_term from public.sarangbang_terms
   where start_date <= p_week + 6 and (end_date is null or end_date >= p_week)
   order by start_date desc limit 1;
  if v_term is null then
    select id into v_term from public.sarangbang_terms where is_current limit 1;
  end if;
  v_checked := exists (select 1 from public.attendance where week_start = p_week);
  select * into v_shep from public.members where active and leader_title = '목자' order by created_at limit 1;

  select coalesce(jsonb_agg(g.obj order by g.sort_order, g.leader_name), '[]'::jsonb) into v_groups
  from (
    select s.sort_order, l.display_name as leader_name,
      jsonb_build_object(
        'leader', l.display_name,
        'members', (
          select coalesce(jsonb_agg(jsonb_build_object(
                   'name', m.display_name,
                   'label', m.display_name || coalesce('(' || (extract(year from m.birthday)::int - 1950) || ')', ''),
                   'att', case when not v_checked then '/'
                               else (case when coalesce(a.worship, false) then 'O' else 'X' end) || '/' ||
                                    (case when coalesce(a.meeting, false) then 'O' else 'X' end) end,
                   'reason', coalesce(a.absence_reason, ''),
                   'prayer', coalesce(p.content, '')
                 ) order by (m.id <> s.leader_id), m.birthday nulls last, m.display_name), '[]'::jsonb)
          from public.members m
          left join public.attendance a on a.member_id = m.id and a.week_start = p_week
          left join public.prayer_requests p on p.member_id = m.id and p.week_start = p_week
          where m.active and m.id is distinct from v_shep.id and (m.id = s.leader_id or m.id in (
            select sm.member_id from public.sarangbang_members sm where sm.sarangbang_id = s.id))
        )
      ) as obj
    from public.sarangbangs s
    join public.members l on l.id = s.leader_id
    where s.term_id = v_term
  ) g;

  -- 목자: 문태웅 사랑장 표 맨 아래 (last = 표의 마지막 줄에 고정)
  if v_shep.id is not null and jsonb_array_length(v_groups) > 0 then
    select jsonb_build_object(
             'name', v_shep.display_name,
             'label', v_shep.display_name || coalesce('(' || (extract(year from v_shep.birthday)::int - 1950) || ')', ''),
             'att', case when not v_checked then '/'
                         else (case when coalesce(a.worship, false) then 'O' else 'X' end) || '/' ||
                              (case when coalesce(a.meeting, false) then 'O' else 'X' end) end,
             'reason', coalesce(a.absence_reason, ''),
             'prayer', coalesce((select content from public.prayer_requests where member_id = v_shep.id and week_start = p_week), ''),
             'last', true)
      into v_shep_obj
      from (select 1) x
      left join public.attendance a on a.member_id = v_shep.id and a.week_start = p_week;
    select coalesce((select (e.ord - 1)::int from jsonb_array_elements(v_groups) with ordinality e(g, ord)
                     where e.g->>'leader' = '문태웅' limit 1), 0) into v_idx;
    v_groups := jsonb_set(v_groups, array[v_idx::text, 'members'],
                          (v_groups->v_idx->'members') || jsonb_build_array(v_shep_obj));
  end if;

  return jsonb_build_object(
    'week', p_week,
    'dateLabel', to_char(p_week, 'YY.MM.DD'),
    'year', extract(year from p_week)::int,
    'month', extract(month from p_week)::int,
    'checked', v_checked,
    'shepherd', v_shep.display_name,
    'content', coalesce((select content from public.meeting_notes where week_start = p_week), ''),
    'groups', v_groups
  );
end $$;
revoke all on function public.docs_week_payload(date) from public, anon, authenticated;
grant execute on function public.docs_week_payload(date) to service_role;
