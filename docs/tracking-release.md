# Release 1.0 · Effortless Tracking

Review this release independently before merging or applying the migration. Release 1.1 (public list challenges) follows approval and production verification.

## Local preview

Use the app's usual local provider configuration. The Quick Log preview stores writes in a disposable PostgreSQL database. It does not change the destination of existing production integrations such as authentication or editing Cravelists. Use a signed-out browser for the sample walkthrough.

```sh
export TRACKING_SANDBOX=$(openssl rand -hex 24)
export NEXT_PUBLIC_TRACKING=preview
node tests/tracking/preview.mjs &
db=$!
trap 'kill "$db"' EXIT
pnpm dev --hostname 127.0.0.1 --port 3387
```

Open /library. Restarting the sample database resets the fixture. Preview uses a single test identity on loopback. Never set the preview flag or TRACKING_SANDBOX in a hosted environment.

1. Check off Arrival, then Undo. Tap the title to set an earlier date, a rating and a private note.
2. Open Severance. Episodes one and two are historical. Try a range or Catch up and confirm the resulting entries in History.
3. Search Quick Log for a movie, anime or book. Save it, start it, or mark it finished. Use History to edit or remove one event.
4. Log a title from Discover. Check Library and the new private highlight. A separate Cravelist edit or Journey advancement still has its existing visibility rules.

## Data and rollout

- Run `pnpm test`, `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm build`. The SQL tests use local PGlite with mock auth, synthetic rows and two distinct owners.
- After review, confirm a current recovery point and apply only the additive media activity migration. Leave NEXT_PUBLIC_TRACKING unset until reconciliation and authenticated checks pass.
- Compare the following aggregates immediately after the backfill. Migrated should match identifiable. Review unresolved source references privately. Do not assign an arbitrary date or provider ID.

```sql
select * from tracking_private.reconciliation;
select count(*) migrated from public.media_activity_events where legacy_key is not null;
select source, count(*) from tracking_private.ranked where stable_key is null group by source;
```

- Set NEXT_PUBLIC_TRACKING=1 in a private preview against the migrated database. Verify guest sign-in resumption, signed-in owner actions, private history across devices and lack of cross-account visibility. Check public lists and public stats before and after a private log.
- After those checks, enable the flag for the approved production build. Rebuild without the flag to roll back the UI. Retain private events for recovery. Review sync failures, log latency, usage and Discover performance.
- Owners read their own activity through row-level security. The server sends commands to tracking_command. Refresh reconciles legacy statuses when opening Library. Private commands do not write shared collections, public profile totals or the Journey feed. Private history is a separate view of progress. Removing an imported event hides the diary entry and preserves its original record.
- Completion dates are local calendar dates. Historical UTC timestamps use their UTC day. Episode update timestamps are insufficient to infer viewing dates. Unknown dates stay null. Count only dated completions, rewatches and episodes for recaps. Exclude show runtime when counting episodes.
- The admin-only tracking_private.weekly_retention view counts distinct UTC logging days per week. It excludes imports, undone events and saves. The historical proxy uses mutable status timestamps, so establish a fresh cohort after launch.

## Live migration reconciliation · 2027-01-01 UTC

Supabase recorded version `20270101215014` for media_activity. Do not reapply it. The subsequent Challenges migration is recorded in challenges-release.md. The local authenticated preview uses NEXT_PUBLIC_TRACKING=1.

| Source | Eligible | Imported | Overlaps |
| --- | ---: | ---: | ---: |
| Standalone statuses | 35 | 19 | 16 |
| Cravelists | 49 | 45 | 4 |
| Journeys | 7 | 7 | 0 |
| Episodes | 494 | 494 | 0 |
| Total | 585 | 565 | 20 |

The post-migration count matched the expected 565 with zero unresolved records. The source checksum was unchanged. 57 events had dates. All 494 episode catch-ups remained undated. Anonymous reads and RPC execution were denied. The security advisor flags authenticated execution of tracking_command, which is intentional. The function uses auth.uid() for ownership and an empty search path. Direct inserts are disabled.
