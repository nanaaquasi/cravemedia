import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
export const owner = "10000000-0000-4000-8000-000000000001",
  stranger = "10000000-0000-4000-8000-000000000002";
export async function fixture() {
  const db = new PGlite();
  await db.exec(`
create role authenticated;create role anon;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
create table profiles(id uuid primary key);
insert into profiles values ('${owner}'),('${stranger}');
create table user_media_status(user_id uuid,media_type text,media_id text,status text,finished_at timestamptz,runtime_minutes int);
create table collections(id text primary key,user_id uuid,is_public boolean default false);
create table collection_items(id int,collection_id text,media_type text,media_id text,metadata jsonb,title text,image_url text,status text,finished_at timestamptz,runtime_minutes int,item_rating numeric);
create table journeys(id int,user_id uuid,content_type text,items jsonb);
create table journey_progress(id int,user_id uuid,journey_id int,item_position int,item_title text,completed_at timestamptz,item_runtime_minutes int,item_rating numeric,status text);
create table episode_progress(id int,user_id uuid,media_id text,season_number int,episode_number int,status text,runtime_minutes int);
insert into collections(id,user_id) values(1,'${owner}'),(2,'${owner}');
insert into collection_items values
(1,1,'movie','157336',null,'Interstellar','https://image.tmdb.org/t/p/w342/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg','watched','2026-12-25',169,5),
(2,2,'movie','157336',null,'Interstellar',null,'watched','2026-12-25',169,5),
(3,1,'tv','95396',null,'Severance','https://image.tmdb.org/t/p/w342/lFf6LLrQjYldcZItzOkGmMMigP7.jpg','watching',null,null,null),
(4,2,'book','book-fallback-1',null,'Unknown',null,'watched',null,null,null);
insert into user_media_status values('${owner}','movie','157336','watched','2026-12-25',169);
insert into journeys values(1,'${owner}','movie','[{"externalId":"157336","title":"Interstellar"},{"externalId":"27205","title":"Inception"}]');
insert into journey_progress values(1,'${owner}',1,1,'Interstellar','2026-12-25',169,5,'completed'),(2,'${owner}',1,2,'Inception',null,148,4,'completed'),(3,'${owner}',1,3,'Missing',null,null,null,'completed');
insert into episode_progress values(1,'${owner}','95396',1,1,'watched',57),(2,'${owner}','95396',1,2,'watched',53);
`);
  await db.exec(
    readFileSync(
      "supabase/migrations/20270101215014_media_activity.sql",
      "utf8",
    ),
  );
  await db.exec("grant select on collections,collection_items to authenticated");
  await db.exec(
    readFileSync("supabase/migrations/20270101220535_challenges.sql", "utf8"),
  );
  const rows = async (sql, args = []) => (await db.query(sql, args)).rows;
  const command = (cmd) =>
    rows("select tracking_command($1::jsonb)", [JSON.stringify(cmd)]);
  const as = (id) =>
    db.exec("set role authenticated;set test.uid='" + id + "'");
  const read = () =>
    rows(
      "select * from media_activity_events order by recorded_at desc,season desc,episode desc",
    );
  return { db, rows, as, command, read };
}
