-- Deploy after media_activity_events. Only the participant may read a score.
create table public.challenge_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  challenge_id text not null,
  selected text[] not null,
  updated_at timestamptz not null default now(),
  primary key (user_id,challenge_id)
);
alter table public.challenge_progress enable row level security;
revoke all on public.challenge_progress from public,anon,authenticated;
grant select on public.challenge_progress to authenticated;
create policy private_scores on public.challenge_progress for select to authenticated
 using(user_id=(select auth.uid()) and (challenge_id in ('sci-fi','one-more-episode','anime','page-to-screen')
 or exists(select from public.collections c where c.id::text=challenge_id and c.is_public
 and exists(select from public.collection_items i where i.collection_id=c.id))));

create function public.save_challenge(cmd jsonb) returns int language plpgsql
 security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); challenge text:=cmd->>'challenge'; mode text:=cmd->>'mode';
 added int:=0;
begin
 if u is null or mode is null or mode not in ('score','history','remaining') then raise exception 'Invalid request'; end if;
 if challenge not in ('sci-fi','one-more-episode','anime','page-to-screen') then
   perform 1 from public.collections c where c.id::text=challenge and c.is_public
     and exists(select from public.collection_items i where i.collection_id=c.id) for share;
   if not found then raise exception 'Unavailable'; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 insert into public.challenge_progress(user_id,challenge_id,selected)
 values(u,challenge,array(select distinct jsonb_array_elements_text(cmd->'selected')))
 on conflict(user_id,challenge_id) do update set selected=excluded.selected,updated_at=now();
 if mode<>'score' then
   insert into public.media_activity_events(user_id,media_type,media_id,title,poster,kind,source)
   select u,i.type,i.id,i.title,i.poster,case mode when 'history' then 'completed' else 'saved' end,'challenge'
   from jsonb_to_recordset(cmd->'items') as i(type text,id text,title text,poster text)
   where i.id is not null and not exists(
    select from public.media_activity_events a where a.user_id=u and not a.removed
     and a.media_type=i.type and a.media_id=i.id
     and (mode='remaining' or a.kind in ('completed','rewatch'))
   ) on conflict do nothing;
   get diagnostics added=row_count;
 end if;
 return added;
end $$;
revoke execute on function public.save_challenge(jsonb) from public,anon;
grant execute on function public.save_challenge(jsonb) to authenticated;
