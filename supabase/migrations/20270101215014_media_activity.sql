-- Private diary. No triggers into public profiles, feeds or shared lists.
create table public.media_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_type text not null check (media_type in ('movie','tv','anime','book')),
  media_id text not null check (length(media_id)>0),
  title text, poster text,
  kind text not null check (kind in ('started','completed','rewatch','episode','caught_up','saved')),
  experienced_on date, recorded_at timestamptz not null default now(),
  runtime_minutes int check(runtime_minutes>0),
  rating numeric check (rating between 0 and 5), note text check(length(note)<=2000),
  season int, episode int, source text not null,
  request_id uuid not null default gen_random_uuid(),
  legacy_key text, removed boolean not null default false,
  check ((season is null and episode is null and kind not in ('episode','caught_up'))
    or (season is not null and episode is not null and season>=0 and episode>0 and media_type='tv' and kind in ('episode','caught_up'))),
  check (kind <> 'caught_up' or experienced_on is null),
  unique(user_id,legacy_key),
  unique nulls not distinct (user_id,request_id,season,episode)
);
create index activity_recent on public.media_activity_events(user_id,recorded_at desc) where not removed;
-- One base completion per title or episode. Rewatches are explicit.
create unique index activity_once on public.media_activity_events
 (user_id,media_type,media_id,coalesce(season,-1),coalesce(episode,-1))
 where kind in ('completed','episode','caught_up') and not removed;
alter table public.media_activity_events enable row level security;
revoke all on public.media_activity_events from anon, authenticated;
grant select on public.media_activity_events to authenticated;
create policy diary_owner on public.media_activity_events for select to authenticated
 using(user_id=(select auth.uid()) and not removed);

-- Keep all original records. Never assign a viewing date from an episode update time.
create schema if not exists tracking_private;
revoke all on schema tracking_private from public, anon, authenticated;
create view tracking_private.sources as
select user_id,media_type,media_id,null::text title,null::text poster,
 case status when 'watched' then 'completed' else 'started' end kind,
 finished_at finished, runtime_minutes mins, null::numeric rating,
 null::int season,null::int episode,'status' source, media_type||':'||media_id ref
 from public.user_media_status where status in ('watched','watching')
union all
select c.user_id,i.media_type,coalesce(nullif(i.metadata->>'externalId',''),i.media_id),
 i.title,i.image_url,case i.status when 'watching' then 'started' else 'completed' end,
 i.finished_at,i.runtime_minutes,i.item_rating,null,null,'collection',i.id::text
 from public.collection_items i join public.collections c on c.id=i.collection_id
 where i.status in ('watched','finished','watching')
union all
select p.user_id,coalesce(t->>'type',j.content_type),t->>'externalId',p.item_title,t->>'posterUrl',
 'completed',p.completed_at,p.item_runtime_minutes,p.item_rating,null,null,'journey',p.id::text
 from public.journey_progress p join public.journeys j on j.id=p.journey_id and j.user_id=p.user_id
 left join lateral (select j.items->(p.item_position-1) as t) x on p.item_position>0
 and lower(trim(j.items->(p.item_position-1)->>'title'))=lower(trim(p.item_title))
 where p.status='completed'
union all
select user_id,'tv',media_id,null,null,'caught_up',null,runtime_minutes,null,
 season_number,episode_number,'episode',id::text from public.episode_progress
 where status='watched';

create view tracking_private.ranked as
select *,case when media_type in ('movie','anime','tv','book') and length(trim(media_id))>0
 and media_id not like '%-fallback-%' and (media_type='book' or media_id ~ '^[0-9]+$')
 then jsonb_build_array(media_type,media_id,season,episode)::text end stable_key,
 row_number() over(partition by user_id,media_type,media_id,season,episode
 order by (kind='completed') desc,finished desc nulls last,title nulls last,source,ref) n,
 max(title) over(partition by user_id,media_type,media_id) known_title,
 max(poster) over(partition by user_id,media_type,media_id) known_poster
 from tracking_private.sources;

create view tracking_private.reconciliation as
select count(*) filter(where stable_key is not null and n=1) identifiable,
 count(*) filter(where stable_key is not null and n>1) duplicates,
 count(*) filter(where stable_key is null) unresolved from tracking_private.ranked;

create function tracking_private.sync_history(owner_id uuid) returns void
 language plpgsql set search_path='' as $$
begin
 insert into public.media_activity_events as a
 (user_id,media_type,media_id,title,poster,kind,experienced_on,runtime_minutes,rating,
 season,episode,source,legacy_key,recorded_at)
 select user_id,media_type,media_id,coalesce(title,known_title),coalesce(poster,known_poster),
 kind,case when kind='completed' then (finished at time zone 'UTC')::date end,
 case when mins>0 and (media_type<>'tv' or episode is not null) then mins end,
 case when rating between 0 and 5 then rating end,season,episode,source,stable_key,
 now()
 from tracking_private.ranked r where stable_key is not null and n=1
 and (owner_id is null or user_id=owner_id)
 and not exists (select from public.media_activity_events e where e.user_id=r.user_id
 and e.media_type=r.media_type and e.media_id=r.media_id and e.legacy_key is null and not e.removed
 and e.kind in ('completed','episode','caught_up') and e.season is not distinct from r.season
 and e.episode is not distinct from r.episode)
 on conflict(user_id,legacy_key) do update set kind=excluded.kind, experienced_on=excluded.experienced_on,
 recorded_at=excluded.recorded_at,runtime_minutes=excluded.runtime_minutes,
 title=coalesce(excluded.title,a.title),poster=coalesce(excluded.poster,a.poster)
 -- Legacy episodes have no viewing dates. Keep any date the owner added.
 where not a.removed and a.kind<>excluded.kind and a.episode is null;
 if owner_id is not null then
 delete from public.media_activity_events a where a.user_id=owner_id and a.legacy_key is not null
 and not exists(select from tracking_private.ranked r where r.user_id=owner_id and r.stable_key=a.legacy_key);
 end if;
end $$;
revoke execute on function tracking_private.sync_history(uuid) from public,anon,authenticated;
select tracking_private.sync_history(null);
do $$
begin
 if (select identifiable from tracking_private.reconciliation) <>
    (select count(*) from public.media_activity_events where legacy_key is not null)
 then raise exception 'Activity reconciliation failed'; end if;
end $$;

-- One transaction per command. The caller cannot select an owner.
create function public.tracking_command(cmd jsonb) returns void language plpgsql
 security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); op text:=cmd->>'op'; entry jsonb; rid uuid;
begin
 if u is null then raise exception 'Authentication required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 if op='refresh' then perform tracking_private.sync_history(u);
 elsif op='undo' then
 update public.media_activity_events set removed=true,note=null,rating=null
 where user_id=u and request_id=(cmd->>'request')::uuid and legacy_key is null;
 elsif op='remove' then
 update public.media_activity_events set removed=true,note=null,rating=null
 where user_id=u and id=(cmd->>'id')::uuid;
 elsif op='edit' then
 update public.media_activity_events set experienced_on=(cmd->>'date')::date,
 kind=case when episode is not null then case when cmd->>'date' is null then 'caught_up' else 'episode' end else kind end,
 rating=(cmd->>'rating')::numeric,note=cmd->>'note'
 where user_id=u and id=(cmd->>'id')::uuid and not removed;
 if not found then raise exception 'Entry unavailable'; end if;
 elsif op='log' then
 rid:=(cmd->>'request')::uuid;
 if exists(select from public.media_activity_events where user_id=u and request_id=rid) then return; end if;
 if jsonb_array_length(cmd->'entries') not between 1 and 5000 then raise exception 'Invalid batch'; end if;
 for entry in select value from jsonb_array_elements(cmd->'entries') loop
 insert into public.media_activity_events(user_id,media_type,media_id,title,poster,kind,experienced_on,
 runtime_minutes,rating,note,season,episode,source,request_id)
 values(u,cmd->>'type',cmd->>'mediaId',cmd->>'title',cmd->>'poster',entry->>'kind',
 (cmd->>'date')::date,(entry->>'minutes')::int,(cmd->>'rating')::numeric,cmd->>'note',
 (entry->>'season')::int,(entry->>'episode')::int,'quick_log',rid)
 on conflict do nothing;
 end loop;
 else raise exception 'Invalid action'; end if;
end $$;
revoke execute on function public.tracking_command(jsonb) from public,anon;
grant execute on function public.tracking_command(jsonb) to authenticated;

-- Admin-only weekly metric. Count days logged, not backdated viewing days.
create view tracking_private.weekly_retention as
select week_start,count(*) logging_users,count(*) filter(where days>=2) repeat_loggers
from (
 select user_id,date_trunc('week',recorded_at at time zone 'UTC')::date week_start,
 count(distinct (recorded_at at time zone 'UTC')::date) days
 from public.media_activity_events
 where not removed and source='quick_log' and kind<>'saved'
 group by 1,2
) per_user group by week_start;
