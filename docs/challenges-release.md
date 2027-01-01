# Cravelist Challenges 1.1

This branch builds on Effortless Tracking. Release 1.0 must be reviewed and its database migration applied first. The live database supports private scores. The hosted application still needs release approval.

## Preview

Enable NEXT_PUBLIC_CHALLENGES=1 at build time. For local sample data only, use NEXT_PUBLIC_TRACKING=preview and start tests/tracking/preview.mjs with the same random TRACKING_SANDBOX and TRACKING_PREVIEW_PORT as the Next server. The disposable sample account is shared by visitors to that process. Keep it on loopback. Restarting the database resets it. The four starter lists live in src/lib/challenge-catalog.ts. Community lists use read-only anonymous Supabase queries and require a public, nonempty collection.

1. Open /challenge/sci-fi in a clean browser. Try the sample account before picking to see Library matches. Return to guest mode and check five covers. Reload and verify 5/12.
2. Share the score. Verify the story and post PNGs, copy the link and open it in another browser. The target should be 5/12 and the new player should start at zero. The URL contains a self-reported score and list size. The card shows up to five picks.
3. Try the sample account again. Save progress and check that Library is unchanged. Confirm an import and verify only missing completions are added with unknown dates. Save remaining titles and verify existing activity is preserved.
4. Test a community list from Discover, then test changing visibility and removing titles using disposable fixtures. Check that a stale submission fails. Verify sign-in, signup, cross-device saves, Web Share on a phone and social previews on a hosted review build before publishing.

## Rollout

Run pnpm test, pnpm exec tsc --noEmit, pnpm lint and pnpm build. Supabase recorded migrations 20270101215014_media_activity.sql and 20270101220535_challenges.sql. Both are applied. Do not reapply them. Use NEXT_PUBLIC_TRACKING=1 and NEXT_PUBLIC_CHALLENGES=1 for the integrated release. Do not set sandbox variables on hosted builds. Rebuild without NEXT_PUBLIC_CHALLENGES to disable entry points and server actions while retaining private scores.

Challenge started records the first toggle. Challenge completed records opening the scorecard once per play. Track native shares, downloads and link copies separately. A download or copy does not prove a post was published. Signup completion measures immediate email signup sessions returning to the game. Other successful returns are sign-in events. No selected title IDs, account identifiers or notes are included in custom events. Preview mode suppresses these events.

## Phase F review

The authenticated preview on port 3407 uses live tracking and scores. Port 3404 uses disposable tracking and scores. Cravelist and Journey editing can still write to the live account on either port.

- Verified all four starter games, history prefill, a public community game, private link denial, explicit import confirmation and both card sizes. The browser generated 1080 × 1920 and 1080 × 1350 images.
- The disposable diary passed one-tap completion, episode advancement and undo. Guest selection survived reload and the sample account restored its saved score. Server action tests used an in-memory transport for collection edits, visibility and Journey progression.
- Live checks confirmed RLS, no anonymous score reads or saves, and no direct authenticated inserts. The authenticated save_challenge function intentionally runs with elevated privileges, uses auth.uid() for ownership and sets an empty search path.
- Before public release, verify native sharing on a phone, hosted link previews and cross-device score persistence. No external posts were made.
